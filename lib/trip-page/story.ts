// ============================================
// The trip page's story, made from the trip's facts (stage A)
// ============================================
// docs/plans/TRIP-PAGE.md §3–4. Turns what the system already holds about a
// trip into the parts of the editorial page: the cities line, the chapters,
// each day's timeline and facts, and what the price covers or doesn't.
//
// FACTS ONLY. Nothing here invents a place, a time, a fee or a promise: every
// line comes from a day field or a priced service line. The written story
// (stage B) will sit on top of this and fall back to it.
//
// Service lines arrive already reduced by the loader to { day, type, name,
// kind }: never a supplier, a cost or a hotel name. `kind` is the pricing
// grid's own tag ("[pricing-grid:entrance_fees]"), used here to classify a
// line and never shown. Pure: the page and the tests share it.

export interface StoryService {
  dayNumber: number
  /** itinerary_services.service_type */
  type: string
  /** itinerary_services.service_name: shown only for places, flights and experiences. */
  name: string
  /** The pricing grid's tag for the line, when it has one ("entrance_fees", "boat_rides"…). */
  kind: string | null
}

export interface StoryDay {
  dayNumber: number
  date: string | null
  title: string | null
  description: string | null
  city: string | null
  overnightCity: string | null
  attractions: string[]
  lunchIncluded: boolean
  dinnerIncluded: boolean
  isArrival: boolean
  isDeparture: boolean
  isFreeDay: boolean
  isCruiseDay: boolean
  flightFrom: string | null
  flightTo: string | null
  roadLine: string | null
}

export interface TimelineStop {
  /** The small label at the left: "Arrival", "Flight", "Visit"… */
  label: string
  heading: string
  text: string | null
}

export interface DayStory {
  dayNumber: number
  date: string | null
  title: string
  /** The italic line under the title: where the day goes. */
  subtitle: string | null
  /** "Egyptologist guide · English · Vehicle and driver". */
  facts: string[]
  description: string | null
  timeline: TimelineStop[]
}

export interface Chapter {
  numeral: string
  title: string
  firstDay: number
  lastDay: number
  summary: string
}

export interface CoverItem { heading: string; text: string | null }

const clean = (v: string | null | undefined) => (v ?? '').replace(/\s+/g, ' ').trim()

/** "Valley Of Kings" → "Valley of Kings": names come typed by hand. */
export function tidyName(name: string): string {
  const small = new Set(['of', 'the', 'and', 'to', 'in', 'on', 'at'])
  return clean(name)
    .split(' ')
    .map((w, i) => (i > 0 && small.has(w.toLowerCase()) ? w.toLowerCase() : w))
    .join(' ')
}

const onBoard = (v: string | null | undefined) => /\bon\s*board\b/i.test(v ?? '')
const kindOf = (s: StoryService) => (s.kind ?? '').toLowerCase()
const typeOf = (s: StoryService) => s.type.toLowerCase()

export const isVisit = (s: StoryService) =>
  ['entrance_fee', 'entrance', 'activity', 'excursion', 'tour'].includes(typeOf(s)) || kindOf(s) === 'entrance_fees'

/** Experiences the grid prices as "other": a boat ride, a balloon, a show. */
export const isExperience = (s: StoryService) =>
  kindOf(s) === 'boat_rides' || kindOf(s) === 'activities' ||
  (typeOf(s) === 'other' && /felucca|motor ?boat|balloon|sound (and|&) light|dinner cruise|camel|horse carriage|show/i.test(s.name))

const isFlight = (s: StoryService) => typeOf(s) === 'flight' || kindOf(s) === 'flights'
const isAirportHelp = (s: StoryService) =>
  kindOf(s) === 'airport_services' || /meet[_\s&-]*(and[_\s-]*)?greet|airport assist/i.test(s.name)
const isAirportRide = (s: StoryService) =>
  ['transportation', 'transport', 'transfer'].includes(typeOf(s)) && /airport/i.test(s.name) && !isAirportHelp(s)
const isVehicle = (s: StoryService) => ['transportation', 'transport', 'transfer'].includes(typeOf(s)) && !isAirportHelp(s)
const isGuide = (s: StoryService) => typeOf(s) === 'guide'
const isMeal = (s: StoryService, meal: 'lunch' | 'dinner') =>
  ['meal', 'lunch', 'dinner'].includes(typeOf(s)) && new RegExp(meal, 'i').test(`${s.type} ${s.name}`)

const LANGUAGES = ['English', 'French', 'Spanish', 'German', 'Italian', 'Portuguese', 'Russian', 'Japanese', 'Chinese', 'Mandarin', 'Korean', 'Arabic', 'Dutch', 'Polish', 'Greek', 'Turkish']

/** "English (egyptologist)" → { language: "English", egyptologist: true }. */
export function guideFacts(names: string[]): { language: string | null; egyptologist: boolean } {
  const all = names.join(' ')
  const language = LANGUAGES.find(l => new RegExp(`\\b${l}\\b`, 'i').test(all)) ?? null
  return { language, egyptologist: /egyptolog/i.test(all) }
}

function uniq<T>(xs: T[]): T[] { return [...new Set(xs)] }

/** The day's places, in order, without repeats: its attractions and the sites it pays entry to. */
export function dayVisits(day: StoryDay, services: StoryService[]): string[] {
  const names = [
    ...day.attractions.map(tidyName),
    ...services.filter(isVisit).map(s => tidyName(s.name)),
  ].filter(Boolean)
  const seen = new Set<string>()
  return names.filter(n => {
    const k = n.toLowerCase()
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

/** Where the night is spent, as the page says it. */
function nightLine(day: StoryDay): { heading: string; text: string | null } | null {
  if (day.isDeparture || !day.overnightCity) return null
  if (onBoard(day.overnightCity)) return { heading: clean(day.overnightCity), text: 'Overnight on the Nile.' }
  return { heading: clean(day.overnightCity), text: null }
}

export function dayStory(day: StoryDay, services: StoryService[], isFirst: boolean, isLast: boolean): DayStory {
  const mine = services.filter(s => s.dayNumber === day.dayNumber)
  const visits = dayVisits(day, mine)
  const guide = guideFacts(mine.filter(isGuide).map(s => s.name))
  const hasGuide = mine.some(isGuide)
  const hasVehicle = mine.some(isVehicle)
  const arriving = day.isArrival || (isFirst && mine.some(s => isAirportHelp(s) || isAirportRide(s)))
  const leaving = day.isDeparture || (isLast && !day.overnightCity)
  const flights = uniq([
    ...(day.flightFrom && day.flightTo ? [`${clean(day.flightFrom)} to ${clean(day.flightTo)}`] : []),
    ...mine.filter(isFlight).map(s => tidyName(s.name)),
  ])
  const city = clean(day.city) || null
  const night = clean(day.overnightCity) || null

  const timeline: TimelineStop[] = []
  if (arriving) {
    timeline.push({
      label: 'Arrival',
      heading: city ? `Arrival in ${city}` : 'Arrival',
      text: mine.some(isAirportHelp) ? 'Met at the airport and helped through arrival.' : null,
    })
    if (mine.some(isAirportRide)) timeline.push({ label: 'Transfer', heading: 'To your hotel', text: null })
  }
  for (const f of flights) timeline.push({ label: 'Flight', heading: f, text: null })
  if (day.roadLine) timeline.push({ label: 'On the road', heading: day.roadLine, text: null })
  if (day.isCruiseDay && visits.length === 0 && !arriving && !leaving) {
    timeline.push({ label: 'On the Nile', heading: 'A day sailing', text: null })
  }
  visits.forEach((v, i) => timeline.push({
    label: i === 0 ? 'Visit' : '',
    heading: v,
    text: i === 0 && hasGuide ? (guide.egyptologist ? 'With your Egyptologist guide.' : 'With your guide.') : null,
  }))
  for (const e of uniq(mine.filter(isExperience).map(s => tidyName(s.name)))) {
    timeline.push({ label: 'Experience', heading: e, text: null })
  }
  if (day.isFreeDay && visits.length === 0) timeline.push({ label: 'At leisure', heading: 'Time of your own', text: 'No visits planned: the day is yours.' })
  if (day.lunchIncluded || mine.some(s => isMeal(s, 'lunch'))) timeline.push({ label: 'Lunch', heading: 'Lunch is included', text: null })
  if (day.dinnerIncluded || mine.some(s => isMeal(s, 'dinner'))) timeline.push({ label: 'Dinner', heading: 'Dinner is included', text: null })
  if (leaving) {
    timeline.push({
      label: 'Departure',
      heading: city ? `Departure from ${city}` : 'Departure',
      text: mine.some(isAirportHelp) ? 'Taken to the airport and helped through departure.'
        : mine.some(isAirportRide) ? 'Transfer to the airport.' : null,
    })
  } else {
    const n = nightLine(day)
    if (n) timeline.push({ label: 'Overnight', ...n })
  }

  const facts = [
    hasGuide ? (guide.egyptologist ? 'Egyptologist guide' : 'Guide') : null,
    hasGuide && guide.language ? guide.language : null,
    hasVehicle ? 'Vehicle and driver' : null,
  ].filter((x): x is string => !!x)

  const subtitle = city && night && !onBoard(night) && night.toLowerCase() !== city.toLowerCase() && !leaving
    ? `${city} to ${night}`
    : city && night && onBoard(night) ? `${city} · on the Nile` : city

  const title = clean(day.title).replace(/^day\s*\d+\s*[:\-–—]\s*/i, '') || (visits[0] ?? city ?? `Day ${day.dayNumber}`)
  return { dayNumber: day.dayNumber, date: day.date, title, subtitle, facts, description: clean(day.description) || null, timeline }
}

/** The trip's cities in the order it reaches them, without repeats. */
export function tripCities(days: StoryDay[]): string[] {
  const out: string[] = []
  for (const d of [...days].sort((a, b) => a.dayNumber - b.dayNumber)) {
    for (const c of [d.city, onBoard(d.overnightCity) ? null : d.overnightCity]) {
      const name = clean(c)
      if (name && !out.some(o => o.toLowerCase() === name.toLowerCase())) out.push(name)
    }
  }
  return out
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI']

export function listWords(xs: string[]): string {
  if (xs.length <= 1) return xs[0] ?? ''
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`
}

/**
 * The trip in parts, for trips of five days or more: consecutive days that
 * sleep in the same place (or on the same boat) make one part; a part with
 * no visits joins the next, so arrival and departure days don't stand alone.
 * None when the trip doesn't divide into 2–5 parts.
 */
export function tripChapters(days: StoryDay[], services: StoryService[]): Chapter[] {
  const sorted = [...days].sort((a, b) => a.dayNumber - b.dayNumber)
  if (sorted.length < 5) return []
  type Group = { key: string; title: string; days: StoryDay[] }
  const groups: Group[] = []
  for (const d of sorted) {
    const cruise = onBoard(d.overnightCity) || d.isCruiseDay
    const base = cruise ? 'cruise' : (clean(d.overnightCity) || '').toLowerCase()
    const last = groups[groups.length - 1]
    if (last && (base === '' || base === last.key)) { last.days.push(d); continue }
    groups.push({ key: base || clean(d.city).toLowerCase(), title: cruise ? 'The Nile cruise' : (clean(d.overnightCity) || clean(d.city) || `Day ${d.dayNumber}`), days: [d] })
  }
  const visitsOf = (g: Group) => uniq(g.days.flatMap(d => dayVisits(d, services.filter(s => s.dayNumber === d.dayNumber))))
  // Fold parts with nothing to see into the next one (the last into the one before).
  const merged: Group[] = []
  let carry: Group | null = null
  for (const g of groups) {
    const cur: Group = carry ? { key: g.key, title: `${carry.title} & ${g.title.replace(/^The /, 'the ')}`, days: [...carry.days, ...g.days] } : g
    carry = null
    if (visitsOf(cur).length === 0) { carry = cur; continue }
    merged.push(cur)
  }
  if (carry) {
    const prev = merged[merged.length - 1]
    if (prev) prev.days.push(...carry.days)
    else merged.push(carry)
  }
  if (merged.length < 2 || merged.length > 5) return []
  return merged.map((g, i) => {
    const visits = visitsOf(g)
    const first = g.days[0].dayNumber
    const lastDay = g.days[g.days.length - 1].dayNumber
    return {
      numeral: ROMAN[i],
      title: g.title,
      firstDay: first,
      lastDay,
      summary: visits.length ? `${listWords(visits.slice(0, 3))}${visits.length > 3 ? ', and more' : ''}.` : '',
    }
  })
}

export function nightsCount(days: StoryDay[]): { hotel: number; cruise: number } {
  let hotel = 0, cruise = 0
  for (const d of days) {
    if (d.isDeparture || !clean(d.overnightCity)) continue
    if (onBoard(d.overnightCity) || d.isCruiseDay) cruise++
    else hotel++
  }
  return { hotel, cruise }
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

/** What the price covers, from the trip's own priced lines, each with the
 *  fact that backs it. The same items the itinerary PDF lists (tripInclusions). */
export function coverIncluded(days: StoryDay[], services: StoryService[], extra: string[] = [], ownHotelDays: readonly number[] = [], guideNote: string | null = null, nightsNote: string | null = null): CoverItem[] {
  const out: CoverItem[] = []
  const nights = nightsCount(days)
  // The customer books their own hotels: only a night with a hotel line of its
  // own counts (a camp). A ship and a guide's room are typed 'accommodation' too.
  if (ownHotelDays.length) {
    nights.hotel = new Set(services.filter(s => ['accommodation', 'hotel'].includes(typeOf(s)) && !['cruise', 'throughout_guide'].includes(kindOf(s) ?? '')).map(s => s.dayNumber)).size
  }
  const types = new Set(services.map(typeOf))
  const has = (...t: string[]) => t.some(x => types.has(x))
  if (nights.hotel > 0 && has('accommodation', 'hotel')) out.push({ heading: 'Hotels', text: `${plural(nights.hotel, 'night')} as set out day by day.${nightsNote ? ` ${nightsNote}` : ''}` })
  if (nights.cruise > 0) out.push({ heading: 'Nile cruise', text: `${plural(nights.cruise, 'night')} on board.${nightsNote && !out.length ? ` ${nightsNote}` : ''}` })
  const flights = uniq(services.filter(isFlight).map(s => tidyName(s.name)))
  if (flights.length) out.push({ heading: 'Domestic flights', text: flights.join(' · ') })
  if (services.some(isAirportHelp)) out.push({ heading: 'Airport assistance', text: 'Met on arrival and helped on departure.' })
  if (services.some(isVehicle)) out.push({ heading: 'Transport', text: 'A vehicle and driver for the transfers and visits listed.' })
  const guides = services.filter(isGuide)
  if (guides.length) {
    // No language for the whole trip when the days have different ones: each day says its own.
    const languages = uniq(guides.flatMap(s => guideFacts([s.name]).language ?? []))
    const language = languages.length === 1 ? languages[0] : null
    // "Egyptologist" for the whole trip only when every guide line says so.
    const allEgyptologists = guides.every(s => /egyptolog/i.test(s.name))
    out.push({ heading: allEgyptologists ? 'Egyptologist guide' : 'Guide', text: guideNote ? `On the touring days. ${guideNote}` : `${language ? `${language}-speaking, on` : 'On'} the touring days.` })
  }
  const sites = uniq(services.filter(isVisit).map(s => tidyName(s.name)))
  if (sites.length) out.push({ heading: 'Entrance fees', text: `For the ${plural(sites.length, 'site')} listed.` })
  const experiences = uniq(services.filter(isExperience).map(s => tidyName(s.name)))
  if (experiences.length) out.push({ heading: listWords(experiences), text: null })
  if (has('meal', 'breakfast', 'lunch', 'dinner') || days.some(d => d.lunchIncluded || d.dinnerIncluded)) {
    out.push({ heading: 'Meals', text: 'As listed day by day.' })
  }
  if (services.some(s => /\bwater\b/i.test(s.name) || kindOf(s) === 'water')) out.push({ heading: 'Bottled water', text: 'On the touring days.' })
  for (const e of extra.map(clean).filter(Boolean)) {
    if (!out.some(o => o.heading.toLowerCase() === e.toLowerCase())) out.push({ heading: e, text: null })
  }
  return out
}

/** The PDF's own list (lib/pdf-generator), each with a plain explanation: no amounts. */
export const DEFAULT_NOT_INCLUDED: CoverItem[] = [
  { heading: 'International flights', text: 'Flights to and from the country are not part of the programme.' },
  { heading: 'Travel insurance', text: 'Strongly recommended. Please arrange travel and medical cover before you travel.' },
  { heading: 'Personal expenses and tips', text: 'Drinks, shopping and tips are at your discretion.' },
  { heading: 'Anything not listed as included', text: 'If you would like something added, just ask us.' },
]

export function coverNotIncluded(exclusions: string[] = [], ownHotels: string | null = null, different: CoverItem[] = []): CoverItem[] {
  const own = exclusions.map(clean).filter(Boolean)
  const list = own.length ? own.map(heading => ({ heading, text: null })) : DEFAULT_NOT_INCLUDED
  // First: what makes this version different (lib/quotes/variant-choices).
  const first = [...(ownHotels ? [{ heading: 'Hotels', text: `You book your own. ${ownHotels}` }] : []), ...different]
  return first.length ? [...first, ...list] : list
}

export interface Glance { label: string; value: string; note: string | null }

/** The four facts under the welcome. */
export function atAGlance(input: { totalDays: number | null; travellers: number | null; language: string | null; tier: string | null; nights: { hotel: number; cruise: number } }): Glance[] {
  const out: Glance[] = []
  if (input.totalDays) out.push({ label: 'Duration', value: String(input.totalDays), note: input.totalDays === 1 ? 'day' : 'days' })
  if (input.travellers) out.push({ label: 'Party', value: String(input.travellers), note: input.travellers === 1 ? 'guest' : 'guests' })
  if (input.language) out.push({ label: 'Language', value: input.language.slice(0, 2).toUpperCase(), note: `${input.language}-speaking guides` })
  const nights = input.nights.hotel + input.nights.cruise
  if (input.tier) out.push({ label: 'Style', value: input.tier.charAt(0).toUpperCase() + input.tier.slice(1), note: nights ? `${plural(nights, 'night')}${input.nights.cruise ? `, ${input.nights.cruise} on the Nile` : ''}` : null })
  return out
}

const NUMBER_WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve']
export const inWords = (n: number) => NUMBER_WORDS[n] ?? String(n)

/** The welcome under the hero, from facts only. None for a one-day trip. */
export function welcomeText(input: { firstName: string | null; travellers: number | null; totalDays: number | null; cities: string[]; booked?: boolean; noPrice?: boolean }): { heading: string; text: string } | null {
  if (!input.totalDays || input.totalDays < 2) return null
  const party = !input.travellers || input.travellers === 1 ? 'you' : `your party of ${inWords(input.travellers)}`
  const through = input.cities.length ? ` through ${listWords(input.cities.slice(0, 6))}` : ''
  return {
    heading: input.firstName ? `Welcome, ${input.firstName}.` : 'Welcome.',
    text: `For ${party} we have planned ${inWords(input.totalDays)} days${through}. Every day is set out below: where you go, what you see and where you stay, followed by ${input.booked ? 'your payments and your travellers\' details' : input.noPrice ? 'everything the trip includes' : 'the price and everything it covers'}.`,
  }
}
