// ============================================
// Trip plans — the programme first, the price later (pure)
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md. A plan is days with no supplier and no price:
// the city, where they sleep, what is seen, the meals, how they travel. The
// customer agrees to it, then "Price this plan" opens the Pricing Grid with the
// days filled in (planQuoteStart), where they are matched to the day blocks
// and priced as "Quote this tour" does.
//
// Shared by the routes, the editor and the tests.

import { msg } from '@/lib/i18n/core'
import type { QuoteStart, QuoteStartDay } from '@/lib/publish/quote-from-enquiry'
import { cleanChildAges, type ChildAge } from '@/lib/pricing/child-price'

// Said in words in readPatch: change both.
export const MAX_PLAN_DAYS = 60
export const MAX_SIGHTS = 30
const TEXT_MAX = 4000
const SHORT_MAX = 200

export interface PlanMeals { breakfast: boolean; lunch: boolean; dinner: boolean }

export interface PlanDay {
  title: string
  /** Where the day is spent. */
  city: string
  /** Where they sleep that night; '' = the same as the city, or the last night. */
  overnight: string
  description: string
  sights: string[]
  meals: PlanMeals
  /** How they travel that day, in words: "Flight Cairo to Aswan", "Airport pick-up". */
  travel: string
  /** The day block the day came from, kept so pricing can use it. */
  block_code: string | null
}

export type PlanKind = 'plan' | 'saved'
export type PlanStatus = 'draft' | 'sent' | 'changes' | 'agreed' | 'priced' | 'archived'

export interface PlanRow {
  id: string
  kind: PlanKind
  name: string
  status: PlanStatus
  client_id: string | null
  client_name: string | null
  source: string | null
  start_date: string | null
  adults: number | null
  child_ages: unknown
  hotel_level: string | null
  days: unknown
  notes: string | null
  request_text: string | null
  from_saved_id: string | null
  times_used: number
  priced_itinerary_id: string | null
  priced_at: string | null
  /** The first option's name (its days are in days); null = unnamed (529). */
  option_label: string | null
  /** The other options, [{label, days}], up to 2 (529). */
  options: unknown
  /** The option the customer chose (0 = the first), when they did. */
  chosen_option: number | null
  created_at: string
  updated_at: string
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function emptyDay(): PlanDay {
  return { title: '', city: '', overnight: '', description: '', sights: [], meals: { breakfast: false, lunch: false, dinner: false }, travel: '', block_code: null }
}

// The AI reads cities as the codes the rate sheets use (the CITY CODES line in
// app/api/pricing-grid/parse/route.ts). A plan is read by the customer.
const CITY_OF_CODE: Record<string, string> = {
  CAI: 'Cairo', ALX: 'Alexandria', ALY: 'Alexandria', ASW: 'Aswan', LXR: 'Luxor', HRG: 'Hurghada', SSH: 'Sharm El Sheikh',
  RMF: 'Marsa Alam', ABS: 'Abu Simbel', GZA: 'Giza', KOM: 'Kom Ombo', EDU: 'Edfu', EDFU: 'Edfu', ESN: 'Esna',
  SAQ: 'Saqqara', MEM: 'Memphis', FAY: 'Fayoum', SIW: 'Siwa',
}

/** "CAI" → "Cairo", "CAI/ALX" → "Cairo/Alexandria"; names stay as they are. */
export function cityName(s: string): string {
  return s.replace(/\b[A-Z]{3,4}\b/g, w => CITY_OF_CODE[w] ?? w)
}

/** One day as stored: every field present, trimmed and bounded. */
export function cleanDay(raw: unknown): PlanDay {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const m = (d.meals && typeof d.meals === 'object' ? d.meals : {}) as Record<string, unknown>
  const sights = Array.isArray(d.sights)
    ? [...new Set(d.sights.map(s => str(s, SHORT_MAX)).filter(Boolean))].slice(0, MAX_SIGHTS)
    : []
  return {
    title: str(d.title, SHORT_MAX),
    city: cityName(str(d.city, SHORT_MAX)),
    overnight: cityName(str(d.overnight, SHORT_MAX)),
    description: str(d.description, TEXT_MAX),
    sights,
    meals: { breakfast: m.breakfast === true, lunch: m.lunch === true, dinner: m.dinner === true },
    travel: str(d.travel, SHORT_MAX),
    block_code: str(d.block_code, 60) || null,
  }
}

export function cleanDays(raw: unknown): PlanDay[] {
  return Array.isArray(raw) ? raw.slice(0, MAX_PLAN_DAYS).map(cleanDay) : []
}

// ---- Options (529): up to 3 ways of doing the trip; the customer picks one ----

export const MAX_OPTIONS = 3
const LABEL_MAX = 80

export interface PlanOption { label: string; days: PlanDay[] }

/** The other options as stored (after the first), up to 2. */
export function cleanOptions(raw: unknown): PlanOption[] {
  if (!Array.isArray(raw)) return []
  return raw.slice(0, MAX_OPTIONS - 1).map(o => {
    const r = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>
    return { label: str(r.label, LABEL_MAX), days: cleanDays(r.days) }
  })
}

/** Every option of a plan, the first one from days. */
export function planOptions(p: { option_label?: string | null; days: unknown; options?: unknown }): PlanOption[] {
  return [{ label: str(p.option_label, LABEL_MAX), days: cleanDays(p.days) }, ...cleanOptions(p.options)]
}

/** The fields that store a list of options. */
export function storeOptions(list: PlanOption[]): { option_label: string | null; days: PlanDay[]; options: PlanOption[] } {
  const [first, ...rest] = list.length ? list : [{ label: '', days: [] }]
  return {
    option_label: str(first.label, LABEL_MAX) || null,
    days: cleanDays(first.days),
    options: rest.slice(0, MAX_OPTIONS - 1).map(o => ({ label: str(o.label, LABEL_MAX), days: cleanDays(o.days) })),
  }
}

export const optionLetter = (i: number) => String.fromCharCode(65 + i)

/** "Option B: Hotels and train", or "Option B". */
export function optionName(o: { label: string }, i: number): string {
  return o.label ? `Option ${optionLetter(i)}: ${o.label}` : `Option ${optionLetter(i)}`
}

/** What a plan's fields would be, from a request body; undefined = not sent. */
export interface PlanPatch {
  name?: string
  client_id?: string | null
  client_name?: string | null
  start_date?: string | null
  adults?: number | null
  child_ages?: ChildAge[]
  hotel_level?: string | null
  days?: PlanDay[]
  option_label?: string | null
  options?: PlanOption[]
  chosen_option?: number | null
  notes?: string | null
  request_text?: string | null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** The fields a request may change, cleaned. Errors in words for staff. */
export function readPatch(body: unknown): { patch: PlanPatch; error: string | null } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const patch: PlanPatch = {}
  if ('name' in b) patch.name = str(b.name, SHORT_MAX)
  if ('client_id' in b) {
    if (b.client_id !== null && !(typeof b.client_id === 'string' && UUID.test(b.client_id))) return { patch, error: msg('That client is not known.') }
    patch.client_id = (b.client_id as string | null) ?? null
  }
  if ('client_name' in b) patch.client_name = str(b.client_name, SHORT_MAX) || null
  if ('start_date' in b) {
    if (b.start_date !== null && b.start_date !== '' && !(typeof b.start_date === 'string' && ISO_DATE.test(b.start_date) && !Number.isNaN(Date.parse(b.start_date)))) {
      return { patch, error: msg('The arrival date is not a date.') }
    }
    patch.start_date = (b.start_date as string | null) || null
  }
  if ('adults' in b) {
    const n = b.adults === null || b.adults === '' ? null : Number(b.adults)
    if (n !== null && (!Number.isInteger(n) || n < 0 || n > 500)) return { patch, error: msg('The number of adults is not a whole number.') }
    patch.adults = n
  }
  if ('child_ages' in b) {
    const ages = Array.isArray(b.child_ages) ? b.child_ages.slice(0, 20) : []
    // Unknown ages stay unknown (null); cleanChildAges keeps one fewer than pax.
    patch.child_ages = cleanChildAges(ages, ages.length + 1)
  }
  if ('hotel_level' in b) patch.hotel_level = str(b.hotel_level, 60) || null
  if ('days' in b) {
    if (!Array.isArray(b.days)) return { patch, error: msg('The days are missing.') }
    if (b.days.length > MAX_PLAN_DAYS) return { patch, error: msg('A plan can have up to 60 days.') }
    patch.days = cleanDays(b.days)
  }
  if ('option_label' in b) patch.option_label = str(b.option_label, LABEL_MAX) || null
  if ('options' in b) {
    if (!Array.isArray(b.options)) return { patch, error: msg('The options are missing.') }
    if (b.options.length > MAX_OPTIONS - 1) return { patch, error: msg('A plan can have up to 3 options.') }
    if (b.options.some(o => Array.isArray((o as { days?: unknown })?.days) && (o as { days: unknown[] }).days.length > MAX_PLAN_DAYS)) {
      return { patch, error: msg('An option can have up to 60 days.') }
    }
    patch.options = cleanOptions(b.options)
  }
  if ('chosen_option' in b) {
    const c = b.chosen_option === null || b.chosen_option === '' ? null : Number(b.chosen_option)
    if (c !== null && (!Number.isInteger(c) || c < 0 || c >= MAX_OPTIONS)) return { patch, error: msg('That option is not in the plan.') }
    patch.chosen_option = c
  }
  if ('notes' in b) patch.notes = str(b.notes, TEXT_MAX) || null
  if ('request_text' in b) patch.request_text = typeof b.request_text === 'string' ? b.request_text.slice(0, 50_000) || null : null
  return { patch, error: null }
}

/** YYYY-MM-DD plus n days (UTC, so no clock change moves it). */
export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Each day's date, when the plan has an arrival date. */
export function dayDates(startDate: string | null, count: number): (string | null)[] {
  return Array.from({ length: count }, (_, i) => (startDate && ISO_DATE.test(startDate) ? addDays(startDate, i) : null))
}

/** "Sun 14 Mar 2027" — written by hand, the same on every server and browser. */
export function shortDate(iso: string | null): string {
  if (!iso || !ISO_DATE.test(iso)) return ''
  const d = new Date(`${iso}T00:00:00Z`)
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getUTCDay()]
  const mo = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]
  return `${wd} ${d.getUTCDate()} ${mo} ${d.getUTCFullYear()}`
}

/** The cities in visiting order, each once: "Cairo, Aswan, Luxor". */
export function planCities(days: PlanDay[]): string[] {
  const out: string[] = []
  for (const d of days) {
    for (const c of [d.city, d.overnight]) {
      const v = c.trim()
      if (v && !out.some(o => o.toLowerCase() === v.toLowerCase())) out.push(v)
    }
  }
  return out
}

/** A name when staff gave none: "Cairo, Aswan and Luxor, 5 days". */
export function suggestedName(days: PlanDay[]): string {
  const cities = planCities(days)
  const where = cities.length <= 1 ? (cities[0] ?? 'Trip') : `${cities.slice(0, -1).join(', ')} and ${cities[cities.length - 1]}`
  return days.length ? `${where}, ${days.length} day${days.length === 1 ? '' : 's'}` : where
}

/** Everyone travelling: the adults and the children. */
export function planPax(adults: number | null, childAges: unknown): number | null {
  const kids = Array.isArray(childAges) ? childAges.length : 0
  const total = (adults ?? 0) + kids
  return total > 0 ? total : null
}

/** A day as the Pricing Grid matches it to a day block: its words. */
function gridDescription(d: PlanDay): string {
  const parts = [d.description]
  if (d.sights.length) parts.push(`Visits: ${d.sights.join(', ')}.`)
  if (d.travel) parts.push(`${d.travel}.`)
  const meals = (['breakfast', 'lunch', 'dinner'] as const).filter(m => d.meals[m])
  if (meals.length) parts.push(`Meals: ${meals.join(', ')}.`)
  if (d.overnight && d.overnight.toLowerCase() !== d.city.toLowerCase()) parts.push(`Overnight in ${d.overnight}.`)
  return parts.filter(Boolean).join(' ').replace(/\.\./g, '.').trim()
}

export function planGridDays(days: PlanDay[]): QuoteStartDay[] {
  return days.map((d, i) => ({ dayNumber: i + 1, title: d.title || `Day ${i + 1}`, city: d.city, description: gridDescription(d) }))
}

/**
 * What the Pricing Grid opens with for "Price this plan" — the same shape as
 * "Quote this tour", so the grid builds and prices it the same way.
 */
export function planQuoteStart(
  p: Pick<PlanRow, 'id' | 'name' | 'client_id' | 'start_date' | 'adults' | 'child_ages' | 'days'> & Partial<Pick<PlanRow, 'client_name' | 'option_label' | 'options'>>,
  option = 0,
): QuoteStart & { planId: string } {
  const all = planOptions(p)
  const chosen = all[option] ?? all[0]
  const days = chosen.days
  const pax = planPax(p.adults, p.child_ages)
  return {
    enquiryId: '',
    planId: p.id,
    reference: null,
    clientId: p.client_id,
    // A name typed on the plan, with or without a client behind it.
    clientName: p.client_name?.trim() || null,
    startDate: p.start_date && ISO_DATE.test(p.start_date) ? p.start_date : null,
    pax,
    childAges: cleanChildAges((Array.isArray(p.child_ages) ? p.child_ages : []) as ChildAge[], pax ?? 0),
    tourTitle: (p.name || suggestedName(days)) + (all.length > 1 && chosen.label ? ` (${chosen.label})` : ''),
    tour: null,
    packageType: null,
    days: planGridDays(days),
  }
}

/** The copy kept by "Save for reuse": no customer, no dates. */
export function savedCopy(p: Pick<PlanRow, 'name' | 'hotel_level' | 'days' | 'notes'> & Partial<Pick<PlanRow, 'option_label' | 'options'>>): {
  kind: 'saved'; name: string; hotel_level: string | null; days: PlanDay[]; option_label: string | null; options: PlanOption[]; notes: string | null; source: 'saved'
} {
  const stored = storeOptions(planOptions(p))
  return { kind: 'saved', name: p.name.trim() || suggestedName(stored.days), hotel_level: p.hotel_level, ...stored, notes: p.notes, source: 'saved' }
}

/** A day block as a plan day. */
export interface BlockLike {
  code: string
  name: string
  city: string | null
  to_city?: string | null
  night?: string | null
  night_place?: string | null
  attractions?: string[] | null
  meals?: unknown
  transport?: string | null
  description?: string | null
}

export function dayFromBlock(b: BlockLike): PlanDay {
  const meals = (b.meals && typeof b.meals === 'object' ? b.meals : {}) as Record<string, { included?: unknown } | undefined>
  const moves = b.night === 'move' && b.to_city
  return cleanDay({
    title: b.name,
    city: b.city ?? '',
    overnight: moves ? b.to_city : (b.night_place ?? ''),
    description: b.description ?? '',
    sights: b.attractions ?? [],
    meals: { breakfast: meals.breakfast?.included === true, lunch: meals.lunch?.included === true, dinner: meals.dinner?.included === true },
    travel: '',
    block_code: b.code,
  })
}

/** A day of the AI's structure-only reading (/api/pricing-grid/parse, mode "structure"). */
export interface ParsedDay {
  dayNumber?: number
  title?: string
  city?: string
  description?: string
  services?: Array<{ text?: string }>
}

const MEAL_WORDS: Array<[keyof PlanMeals, RegExp]> = [
  ['breakfast', /\bbreakfast\b/i],
  ['lunch', /\blunch\b/i],
  ['dinner', /\bdinner\b/i],
]

/** The AI reading's days as plan days: sights from entrance lines, meals, travel. */
export function daysFromParsed(parsed: ParsedDay[]): PlanDay[] {
  return [...parsed]
    .sort((a, b) => (a.dayNumber ?? 0) - (b.dayNumber ?? 0))
    .slice(0, MAX_PLAN_DAYS)
    .map(p => {
      const lines = (p.services ?? []).map(s => (typeof s?.text === 'string' ? s.text.trim() : '')).filter(Boolean)
      const sights = lines
        .map(l => l.match(/^(?:entrance|entry|ticket|tickets|admission)\s+(?:fees?\s+)?(?:to|for)\s+(?:the\s+)?(.+)$/i)?.[1]?.trim())
        .filter((s): s is string => !!s)
      const travel = lines.filter(l => /\b(flight|fly|train|transfer|drive|drop-off|airport|road|cruise|felucca)\b/i.test(l) && !/sightseeing transport/i.test(l))
      const meals = Object.fromEntries(MEAL_WORDS.map(([k, re]) => [k, lines.some(l => re.test(l) && !/\bnot included\b/i.test(l))])) as unknown as PlanMeals
      const overnight = lines.map(l => l.match(/\b(?:hotel|night|overnight|accommodation)\b.*\bin\s+([A-Z][\w\s-]+?)\s*$/)?.[1]).find(Boolean) ?? ''
      return cleanDay({
        title: p.title ?? '',
        city: p.city ?? '',
        overnight,
        description: p.description ?? '',
        sights,
        meals,
        travel: travel.slice(0, 3).join('; '),
        block_code: null,
      })
    })
}

/** Saved plans worth offering for a request: the same cities, about as long. */
export function savedPlanScore(saved: PlanDay[], wanted: { cities: string[]; days: number }): number {
  const have = planCities(saved).map(c => c.toLowerCase())
  const want = wanted.cities.map(c => c.toLowerCase())
  if (!want.length || !have.length) return 0
  const shared = want.filter(c => have.includes(c)).length
  if (!shared) return 0
  const cityScore = shared / Math.max(want.length, have.length)
  const lengthScore = wanted.days > 0 ? 1 - Math.min(1, Math.abs(saved.length - wanted.days) / wanted.days) : 0.5
  return Math.round((cityScore * 0.7 + lengthScore * 0.3) * 100) / 100
}

/** Search the saved plans: every word in the name, the cities or "5 days" ("5 días"). */
export function planMatches(p: { name: string; days: unknown }, query: string): boolean {
  const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const days = cleanDays(p.days)
  const hay = fold(`${p.name} ${planCities(days).join(' ')} ${days.length} days ${days.length} dias ${days.map(d => d.title).join(' ')}`)
  return words.every(w => hay.includes(w))
}

/** The plan as short WhatsApp-ready text (used by stage B; shown as a preview now). */
export function planText(p: { name: string; start_date: string | null; hotel_level_label?: string | null; days: PlanDay[]; options?: PlanOption[] }): string {
  const all = p.options?.length ? p.options : [{ label: '', days: p.days }]
  const lines = [`*${p.name || suggestedName(all[0].days)}*`]
  if (p.hotel_level_label) lines.push(`Hotels: ${p.hotel_level_label}`)
  if (all.length > 1) lines.push(`${all.length} options: tell us which one you prefer.`)
  all.forEach((o, k) => {
    if (all.length > 1) lines.push('', `*${optionName(o, k).toUpperCase()}* (${o.days.length} day${o.days.length === 1 ? '' : 's'})`)
    lines.push(...dayLines(o.days, p.start_date))
  })
  return lines.join('\n')
}

function dayLines(days: PlanDay[], startDate: string | null): string[] {
  const dates = dayDates(startDate, days.length)
  const lines: string[] = []
  days.forEach((d, i) => {
    const when = dates[i] ? ` (${shortDate(dates[i])})` : ''
    lines.push('', `*Day ${i + 1}${when}: ${d.title || d.city || 'Free day'}*`)
    if (d.description) lines.push(d.description)
    if (d.sights.length) lines.push(`Visits: ${d.sights.join(', ')}`)
    if (d.travel) lines.push(d.travel)
    const meals = (['breakfast', 'lunch', 'dinner'] as const).filter(m => d.meals[m])
    if (meals.length) lines.push(`Meals: ${meals.join(', ')}`)
    const night = d.overnight || (i < days.length - 1 ? d.city : '')
    if (night) lines.push(`Night in ${night}`)
  })
  return lines
}
