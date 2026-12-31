// ============================================
// Does a day's text name the hotel or ship its night is priced at?
// ============================================
// A day in the Pricing Grid holds two things that are set apart: the text
// (title and description — the parser's reading of the brief, or the Content
// Library's) and the night's pick in the Hotel or Cruise row. Picking another
// hotel or ship never touched the text, so a quote could price Le Passage and
// CROWN III while its day-by-day still read "transfer to Steigenberger Hotel
// El Tahrir" and "return to Mövenpick Hamees" (ITN-S-2026-7981, 2026-12-04).
// The PDF and the client's share page print both: the overview and the price
// table from the picks, the day text word for word.
//
// This reads the text for every hotel and ship in the agency's rates — every
// tier, not only the trip's — and says where a day names one that is not the
// one priced. The previous night's property is not a mismatch: a day may say
// "check out of …" or "disembark …". A mismatch is reported only with the
// name to put in its place: the property of the same kind priced that night,
// else the night before.
//
// Names are matched on their distinctive words (lib/pricing/hotel-mentions):
// "Steigenberger Hotel El Tahrir" is found by "el tahrir", whole words, with
// chain and generic words free to sit in between or on either side.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import { EGYPT_CITIES } from '@/lib/constants/egypt-cities'
import { isFillerWord, isTownWord } from '@/lib/pricing/hotel-mentions'

export type NightKind = 'hotel' | 'ship'

/** A hotel or ship in the agency's rates (any tier). */
export interface NightProperty {
  id: string
  name: string
  kind: NightKind
  /** The rate's tier (budget / standard / deluxe / luxury), when read. */
  tier?: string | null
}

export interface NightTextMismatch {
  dayNumber: number
  kind: NightKind
  /** The property the text names, as it is in Rates. */
  named: string
  /** The property priced that night (or the night before), as it is in Rates. */
  priced: string
}

interface DayLike {
  dayNumber: number
  title?: string | null
  description?: string | null
  slots?: Array<{ slotId: string; selectedItems?: Array<{ rateId?: string | null; name?: string | null }> }>
}

// Words that say "a ship", not which one.
const SHIP_FILLER = new Set(['ms', 'mv', 'ss', 'nile', 'cruise', 'cruises', 'cruiser', 'ship', 'boat'])
// A ship's prefix is part of its name as written ("MS Hamees").
const SHIP_PREFIX = new Set(['ms', 'mv', 'ss'])
// Joining words: never part of a name's span in the text.
const JOINING = new Set(['the', 'and', 'by', 'a', 'an', 'at', 'of'])

const normWord = (w: string) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')

// Generic words (not chains): never part of a hotel's telling words.
const GENERIC_WORDS = new Set(['hotel', 'hotels', 'resort', 'resorts', 'spa', 'the', 'and', 'by', 'a', 'an', 'at', 'of', 'suites', 'suite', 'inn', 'lodge', 'boutique', 'collection', 'luxury'])

const isFiller = (word: string, kind: NightKind) => isFillerWord(word) || (kind === 'ship' && SHIP_FILLER.has(word))

interface Token { word: string; start: number; end: number }

/** A name does not run across a sentence or a list: "… in Cairo. Pyramids …". */
const broken = (text: string, a: Token, b: Token) => /[.!?;:,()\n]/.test(text.slice(a.end, b.start))

/** A word that is part of the name as written, around its distinctive words. */
const leads = (word: string, kind: NightKind) =>
  !JOINING.has(word) && (isFillerWord(word) || (kind === 'ship' && SHIP_PREFIX.has(word)))

// Words that say the text means a ship: "MS Roman", "Roman cruise", "aboard the Roman".
const SHIP_CUE = new Set([...SHIP_FILLER, 'aboard', 'onboard', 'board', 'embark', 'embarks', 'disembark', 'sail', 'sails', 'sailing'])

/**
 * A ship whose name is one word ("ROMAN", "AGATHA") is also an ordinary word:
 * "a Roman chapel", "Agatha Christie". Such a name counts only where the text
 * plainly means the ship: after the rest of its name ("MS", a chain), written
 * in capitals as the rates have it, or next to a ship word — before it (up to
 * three words back) or right after it.
 */
function meansShip(text: string, toks: Token[], i: number): boolean {
  const raw = text.slice(toks[i].start, toks[i].end)
  if (raw.length >= 3 && raw === raw.toUpperCase() && raw !== raw.toLowerCase()) return true
  for (let k = i - 1; k >= Math.max(0, i - 3); k--) {
    if (broken(text, toks[k], toks[k + 1])) break
    if (SHIP_CUE.has(toks[k].word)) return true
  }
  const next = toks[i + 1]
  return !!next && !broken(text, toks[i], next) && SHIP_CUE.has(next.word)
}

function tokens(text: string): Token[] {
  const out: Token[] = []
  for (const m of text.matchAll(/[\p{L}\p{N}]+/gu)) {
    out.push({ word: normWord(m[0]), start: m.index ?? 0, end: (m.index ?? 0) + m[0].length })
  }
  return out
}

/** The words that identify the property; [] when nothing distinctive is left. */
export function nightNameWords(name: string, kind: NightKind): string[] {
  let words = tokens(name).map(t => t.word).filter(w => !isFiller(w, kind))
  // Only a town is left ("Mövenpick Aswan Resort" → "aswan"): every day in
  // Aswan would "name" it. The chain and the town together, as written
  // (ITN-S-2026-4295, 2026-12-09).
  if (kind === 'hotel' && words.length > 0 && words.every(isTownWord)) {
    const named = tokens(name).map(t => t.word).filter(w => !GENERIC_WORDS.has(w))
    words = named.length >= 2 ? named : []
  }
  // One short word ("Grand", "Tuya") would match half the itineraries.
  return words.join(' ').length >= 5 ? words : []
}

/**
 * Where the text names the property: each span runs over the whole name as
 * written, chain and generic words included ("Steigenberger Hotel El Tahrir").
 */
export function nameSpans(text: string, words: string[], kind: NightKind): Array<{ start: number; end: number }> {
  if (words.length === 0) return []
  const toks = tokens(text)
  const spans: Array<{ start: number; end: number }> = []
  for (let i = 0; i < toks.length; i++) {
    if (toks[i].word !== words[0]) continue
    let at = i
    let matched = 1
    while (matched < words.length) {
      let next = at + 1
      while (next < toks.length && isFiller(toks[next].word, kind) && toks[next].word !== words[matched]) next++
      if (next >= toks.length || toks[next].word !== words[matched] || broken(text, toks[at], toks[next])) break
      at = next
      matched++
    }
    if (matched < words.length) continue
    // Out over the words that belong to the name as written: the chain before
    // it ("Steigenberger", "MS"), and for a hotel the generic words after it
    // ("… Hotel & Resort"). Never a joining word, never past a full stop.
    let first = i
    while (first > 0 && leads(toks[first - 1].word, kind) && !broken(text, toks[first - 1], toks[first])) first--
    // A one-word ship name with nothing of the name before it ("MÖVENPICK",
    // "MS") must plainly mean the ship.
    if (kind === 'ship' && words.length === 1 && first === i && !meansShip(text, toks, i)) continue
    let last = at
    while (kind === 'hotel' && last + 1 < toks.length && leads(toks[last + 1].word, kind) && !broken(text, toks[last], toks[last + 1])) last++
    spans.push({ start: toks[first].start, end: toks[last].end })
    i = at
  }
  return spans
}

interface Known { name: string; kind: NightKind; words: string[]; key: string }

/** One entry per property name: the same hotel has a row per tier and board. */
function knownProperties(catalog: readonly NightProperty[]): Known[] {
  const seen = new Map<string, Known>()
  for (const p of catalog) {
    const words = nightNameWords(p.name, p.kind)
    if (words.length === 0) continue
    const key = `${p.kind}:${words.join(' ')}`
    if (!seen.has(key)) seen.set(key, { name: p.name.trim(), kind: p.kind, words, key })
  }
  return [...seen.values()]
}

const NIGHT_SLOTS: Record<string, NightKind> = { accommodation: 'hotel', cruise: 'ship' }

/** The properties a day's night is priced at. */
function pricedOn(day: DayLike | undefined, byId: Map<string, NightProperty>): Known[] {
  const out: Known[] = []
  for (const slot of day?.slots ?? []) {
    const kind = NIGHT_SLOTS[slot.slotId]
    if (!kind) continue
    for (const item of slot.selectedItems ?? []) {
      const id = String(item.rateId ?? '')
      // The single supplement is the same hotel, not another night.
      if (id.endsWith('_supp')) continue
      // The rate's own name; else the option's, without its "(tier | board)".
      const name = byId.get(id)?.name ?? String(item.name ?? '').replace(/\s*\([^()]*\)\s*$/, '')
      const words = nightNameWords(name, kind)
      if (name.trim()) out.push({ name: name.trim(), kind, words, key: `${kind}:${words.join(' ')}` })
    }
  }
  return out
}

/** Is `named` one of `priced`? An option's name may carry the city after the hotel's. */
const isPriced = (named: Known, priced: Known[]) =>
  priced.some(p => p.kind === named.kind && ` ${p.words.join(' ')} `.includes(` ${named.words.join(' ')} `))

interface Found { known: Known; field: 'title' | 'description'; start: number; end: number }

/** Every property the day's text names, longest name first where two overlap. */
function mentionsIn(day: DayLike, known: Known[]): Found[] {
  const found: Found[] = []
  for (const field of ['title', 'description'] as const) {
    const text = String(day[field] ?? '')
    if (!text.trim()) continue
    const inField: Found[] = []
    for (const k of known) {
      for (const span of nameSpans(text, k.words, k.kind)) inField.push({ known: k, field, ...span })
    }
    // "Old Nile Palace" is not also "Nile Palace".
    inField.sort((a, b) => b.known.words.length - a.known.words.length)
    const kept: Found[] = []
    for (const f of inField) {
      if (!kept.some(o => f.start < o.end && o.start < f.end)) kept.push(f)
    }
    found.push(...kept)
  }
  return found
}

/** One place a text names a property of the rates. `ids`: every rate row of that name. */
export interface PropertyMention { start: number; end: number; name: string; kind: NightKind; ids: string[] }

/**
 * Every hotel or ship of the agency's rates that a text names, in text order;
 * the longest name wins where two overlap. Used to show a customer the
 * category in place of the name (lib/customer-page/property-names).
 */
export function propertyMentions(text: string, catalog: readonly NightProperty[]): PropertyMention[] {
  if (!String(text ?? '').trim()) return []
  const known = knownProperties(catalog)
  const ids = new Map<string, string[]>()
  for (const p of catalog) {
    const words = nightNameWords(p.name, p.kind)
    if (words.length === 0) continue
    const key = `${p.kind}:${words.join(' ')}`
    ids.set(key, [...(ids.get(key) ?? []), p.id])
  }
  const found = mentionsIn({ dayNumber: 0, title: null, description: text }, known)
  return found
    .map(f => ({ start: f.start, end: f.end, name: f.known.name, kind: f.known.kind, ids: ids.get(f.known.key) ?? [] }))
    .sort((a, b) => a.start - b.start)
}

interface Swap extends Found { dayNumber: number; priced: Known }

function swaps(days: readonly DayLike[], catalog: readonly NightProperty[]): Swap[] {
  const known = knownProperties(catalog)
  if (known.length === 0) return []
  const byId = new Map(catalog.map(p => [p.id, p]))
  const byNumber = new Map(days.map(d => [d.dayNumber, d]))
  const out: Swap[] = []
  for (const day of days) {
    const tonight = pricedOn(day, byId)
    const lastNight = pricedOn(byNumber.get(day.dayNumber - 1), byId)
    if (tonight.length === 0 && lastNight.length === 0) continue
    for (const found of mentionsIn(day, known)) {
      if (isPriced(found.known, tonight) || isPriced(found.known, lastNight)) continue
      const priced = tonight.find(p => p.kind === found.known.kind) ?? lastNight.find(p => p.kind === found.known.kind)
      if (!priced) continue
      out.push({ ...found, dayNumber: day.dayNumber, priced })
    }
  }
  return out
}

/** Where a day's text names a hotel or ship other than the one priced. */
export function nightTextMismatches(days: readonly DayLike[], catalog: readonly NightProperty[]): NightTextMismatch[] {
  const seen = new Set<string>()
  const out: NightTextMismatch[] = []
  for (const s of swaps(days, catalog)) {
    const key = `${s.dayNumber}|${s.known.key}`
    if (seen.has(key)) continue
    seen.add(key)
    out.push({ dayNumber: s.dayNumber, kind: s.known.kind, named: s.known.name, priced: s.priced.name })
  }
  return out
}

/**
 * The days with the priced property's name written in place of the other
 * one, in the title and the description. `dayNumbers` limits it to those days.
 */
export function fixNightText<T extends DayLike>(days: readonly T[], catalog: readonly NightProperty[], dayNumbers?: readonly number[]): T[] {
  const all = swaps(days, catalog).filter(s => !dayNumbers || dayNumbers.includes(s.dayNumber))
  if (all.length === 0) return [...days]
  return days.map(day => {
    const mine = all.filter(s => s.dayNumber === day.dayNumber)
    if (mine.length === 0) return day
    const next = { ...day }
    for (const field of ['title', 'description'] as const) {
      let text = String(day[field] ?? '')
      // From the end, so earlier positions stay true.
      for (const s of mine.filter(m => m.field === field).sort((a, b) => b.start - a.start)) {
        text = text.slice(0, s.start) + s.priced.name + text.slice(s.end)
      }
      if (text !== String(day[field] ?? '')) (next as DayLike)[field] = text
    }
    return next
  })
}

const CITY_AT_END = new RegExp(`[\\s,-]+(?:${EGYPT_CITIES.join('|')})$`, 'i')

/**
 * Rates may add the city to a hotel's name ("Pyramids Park Resort Cairo")
 * where the text does not: both are looked for. Two words must be left:
 * "Pyramids" alone is the sight.
 */
const withShortNames = (list: readonly NightProperty[]): NightProperty[] => list.flatMap(p => {
  const short = p.name.trim().replace(CITY_AT_END, '')
  return p.kind === 'hotel' && short !== p.name.trim() && nightNameWords(short, 'hotel').length >= 2 ? [p, { ...p, name: short }] : [p]
})

/** The days with `write` in place of each name found; `changed` is the days it was found on. */
function rewriteNames<T extends DayLike>(days: readonly T[], known: Known[], write: (before: string, found: Found, after: string) => string, tidy = (text: string) => text): { days: T[]; changed: number[] } {
  const changed: number[] = []
  const next = days.map(day => {
    const found = mentionsIn(day, known)
    if (found.length === 0) return day
    changed.push(day.dayNumber)
    const out = { ...day }
    for (const field of ['title', 'description'] as const) {
      // From the end, so earlier positions stay true.
      const mine = found.filter(f => f.field === field).sort((a, b) => b.start - a.start)
      if (mine.length === 0) continue
      let text = String(day[field] ?? '')
      for (const f of mine) text = write(text.slice(0, f.start), f, text.slice(f.end))
      ;(out as DayLike)[field] = tidy(text)
    }
    return out
  })
  return { days: next, changed }
}

/**
 * The days with "your hotel" in place of these hotels' names, for a trip
 * whose customer books their own. Only the hotels taken out: a lunch at
 * another hotel keeps its name. `changed` is the days to read again, because
 * the text around the name may describe the hotel too.
 */
export function writeOwnHotel<T extends DayLike>(days: readonly T[], catalog: readonly NightProperty[], hotelIds: ReadonlySet<string>): { days: T[]; changed: number[] } {
  return rewriteNames(days, knownProperties(withShortNames(catalog.filter(p => p.kind === 'hotel' && hotelIds.has(p.id)))),
    (text, _found, after) => {
      const before = text.replace(/\b(?:the|your)\s+$/i, '')
      const starts = /(?:^|[.!?:\n]\s*)$/.test(before)
      return `${before}${starts ? 'Your' : 'your'} hotel${after}`
    },
    // "your hotel, the Mena House," has said it already.
    text => text.replace(/\b(your hotel),? your hotel\b,?/gi, '$1'))
}

/**
 * The days with the new property's name where the text has the old one's, for
 * a version at another level. `renamed`: the old rate's id to the new one's.
 * By name, not by night: "check out of A, transfer to B" has both.
 */
export function renameProperties<T extends DayLike>(days: readonly T[], catalog: readonly NightProperty[], renamed: ReadonlyMap<string, string>): { days: T[]; changed: number[] } {
  const byId = new Map(catalog.map(p => [p.id, p]))
  const keyOf = (p: NightProperty) => `${p.kind}:${nightNameWords(p.name, p.kind).join(' ')}`
  const to = new Map<string, string>()
  const old: NightProperty[] = []
  for (const [from, next] of renamed) {
    const [a, b] = [byId.get(from), byId.get(next)]
    if (!a || !b || keyOf(a) === keyOf(b)) continue
    for (const p of withShortNames([a])) {
      old.push(p)
      if (!to.has(keyOf(p))) to.set(keyOf(p), b.name.trim())
    }
  }
  return rewriteNames(days, knownProperties(old), (before, found, after) => `${before}${to.get(found.known.key) ?? found.known.name}${after}`)
}

/** "Day 1 names Steigenberger Hotel El Tahrir, but the night is priced at Le Passage." */
export const mismatchLine = (m: NightTextMismatch, { t }: Words = ENGLISH): string => {
  const vars = { day: m.dayNumber, name: m.named, priced: m.priced }
  return m.kind === 'ship'
    ? t('Day {day} names {name}, but the cruise is priced at {priced}.', vars)
    : t('Day {day} names {name}, but the night is priced at {priced}.', vars)
}

// ── A ship the text names, saved under another tier ─────────────────────────

/**
 * The ships the text names that have no rate in the trip's tier. The grid
 * lists and prices only the tier's ships, so such a ship cannot be picked:
 * the parser takes another, and the operator is told why.
 */
export function shipsNamedOffTier(
  text: string,
  ships: ReadonlyArray<{ name: string; tier: string | null }>,
  tier: string,
): Array<{ name: string; tiers: string[] }> {
  const byKey = new Map<string, { name: string; words: string[]; tiers: Set<string> }>()
  for (const s of ships) {
    const words = nightNameWords(s.name, 'ship')
    if (words.length === 0) continue
    const key = words.join(' ')
    const entry = byKey.get(key) ?? { name: s.name.trim(), words, tiers: new Set<string>() }
    entry.tiers.add(s.tier || 'standard')
    byKey.set(key, entry)
  }
  return [...byKey.values()]
    .filter(e => !e.tiers.has(tier) && nameSpans(text, e.words, 'ship').length > 0)
    .map(e => ({ name: e.name, tiers: [...e.tiers].sort() }))
}

/**
 * The cruises the parser picked, read against the trip's tier. The parser now
 * sees every tier's ships (as the grid does), so a ship the text names is
 * used whatever its tier: such a pick is said ("used because the text names
 * it"), a named ship of another tier that still was not picked is said, and
 * an off-tier ship the text does not name (the model ignoring the tier) is
 * said too, so the operator checks it.
 */
export function cruisePicksAgainstTier(
  text: string,
  ships: ReadonlyArray<{ name: string; tier: string | null }>,
  picked: ReadonlyArray<{ name: string; tier: string | null }>,
  tier: string,
): {
  usedNamed: Array<{ name: string; tier: string }>
  missedNamed: Array<{ name: string; tiers: string[] }>
  unnamedOffTier: Array<{ name: string; tier: string }>
} {
  const key = (name: string) => nightNameWords(name, 'ship').join(' ')
  const named = shipsNamedOffTier(text, ships, tier)
  const namedKeys = new Set(named.map(n => key(n.name)))
  const usedNamed = new Map<string, { name: string; tier: string }>()
  const unnamedOffTier = new Map<string, { name: string; tier: string }>()
  const pickedKeys = new Set<string>()
  for (const p of picked) {
    const k = key(p.name)
    if (!k) continue
    pickedKeys.add(k)
    const t = p.tier || 'standard'
    if (t === tier) continue
    if (namedKeys.has(k)) usedNamed.set(k, { name: p.name.trim(), tier: t })
    else unnamedOffTier.set(k, { name: p.name.trim(), tier: t })
  }
  return {
    usedNamed: [...usedNamed.values()],
    missedNamed: named.filter(n => !pickedKeys.has(key(n.name))),
    unnamedOffTier: [...unnamedOffTier.values()],
  }
}

// ── The catalog ─────────────────────────────────────────────────────────────

interface NameReader {
  from(table: string): {
    select(columns: string): { eq(column: string, value: string): PromiseLike<{ data: unknown[] | null; error: { message: string } | null }> }
  }
}

/** Every hotel and ship in the tenant's rates: every tier, switched off or on. */
export async function loadNightProperties(db: NameReader, tenantId: string): Promise<NightProperty[]> {
  const [hotels, ships] = await Promise.all([
    db.from('accommodation_rates').select('id, property_name, hotel_name, tier').eq('tenant_id', tenantId),
    db.from('nile_cruises').select('id, ship_name, tier').eq('tenant_id', tenantId),
  ])
  if (hotels.error) throw new Error(hotels.error.message)
  if (ships.error) throw new Error(ships.error.message)
  const out: NightProperty[] = []
  for (const r of (hotels.data ?? []) as Array<{ id: string; property_name?: string | null; hotel_name?: string | null; tier?: string | null }>) {
    const name = String(r.property_name || r.hotel_name || '').trim()
    if (name) out.push({ id: String(r.id), name, kind: 'hotel', tier: r.tier ?? null })
  }
  for (const r of (ships.data ?? []) as Array<{ id: string; ship_name?: string | null; tier?: string | null }>) {
    const name = String(r.ship_name || '').trim()
    if (name) out.push({ id: String(r.id), name, kind: 'ship', tier: r.tier ?? null })
  }
  return out
}
