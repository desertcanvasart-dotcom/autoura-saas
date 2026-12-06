// ============================================
// The car for a day aboard: the city route that covers the day's sights
// ============================================
// A Nile cruise day in Luxor or Aswan sightsees by road from the ship. The
// transport packages that once priced those days were removed (2026-12-05);
// the city's own routes price them now. Some agencies keep one "Day Tour" per
// city; others (Travel2Egypt) keep one route per visit — "Hotel → Karnak +
// Luxor Temples → Hotel", "Hotel → West Bank → Hotel" — entered as Transfer
// Within City, which a "day tour" lookup never finds.
//
// This picks, among the city's routes, the one whose name (or "Sights
// covered" list) names the day's sights:
//   · the route covering the most of the day's sights; on a tie, the one
//     naming the fewest other stops (Karnak alone → "Karnak Temple", not
//     "Karnak + Luxor Temples");
//   · a West Bank sight (Valley of the Kings, Hatshepsut …) is covered by a
//     route that names the West Bank;
//   · no route names any of them: the city's full-day route ("City Full Day
//     (8 hrs)", "Full Day in Town");
//   · none of those: nothing — the caller leaves a gap, never a guess.
// Only routes inside the city, from its default pickup area (where the ship
// docks), that are not an airport, station or harbour run, an evening or
// dinner transfer, or an overnight. Edfu, Kom Ombo and Esna take no car at
// all (cruise-stops.ts) — the caller checks that first.
//
// Pure: the engine, the grid and the tests share it.

/** A route as the picker reads it. */
export interface CityRoute {
  /** The route's name ("Hotel → Karnak Temple → Hotel"). */
  name: string
  service_type?: string | null
  /** Where it starts (origin_city, else city). */
  origin_city?: string | null
  destination_city?: string | null
  covers_sights?: readonly string[] | null
  /** In the city's default pickup area (no area, or the default one). */
  defaultArea: boolean
}

export interface RoutePick {
  name: string
  how: 'sights' | 'full_day'
  /** The day's sights the route names; the rest are listed for the operator. */
  covered: string[]
  uncovered: string[]
}

/** Service types a sightseeing car can be filed under. */
const SIGHTSEEING_TYPES = new Set(['day_tour', 'half_day', 'long_day_tour', 'transfer_within_city', 'city_transfer'])

/** Routes that are not a day's sightseeing car. */
const NOT_SIGHTSEEING = /\b(airport|station|harbou?r|overnight|next day|over day|dinner|evening|lunch|sound|local transfer|city transfer|stay)\b/i

/** The West Bank of Luxor, by the words of its sights. */
const WEST_BANK = /\b(valley|kings|queens|hatshepsut|bahari|colossi|memnon|habu|ramesseum|madina|medina|shelwit|assasif|nobles|nefertari|tutankhamun|sety|seti|ramesses|merenptah|mernpetah|carter|pabasa|pashedu|qurna|gurna)\b/i

/** Words that never tell one sight from another. */
const GENERIC = new Set(['temple', 'temples', 'tomb', 'tombs', 'of', 'the', 'el', 'al', 'and', 'arm', 'north', 'south', 'first'])

const FULL_DAY = [/\b(full day in town|city full day|town tour)\b/i, /\b(full day|8 ?hrs?)\b/i]

const norm = (s: string | null | undefined) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
const words = (s: string | null | undefined) => norm(s).replace(/[^a-z0-9]+/g, ' ').trim()
  .split(' ').map(w => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w)).filter(Boolean)
const sameCity = (a: string | null | undefined, b: string | null | undefined) => !!words(a).length && words(a).join(' ') === words(b).join(' ')

/** Does the route's text name this sight? */
export function namesSight(routeText: string, sight: string, city: string): boolean {
  const have = words(routeText)
  const text = ` ${have.join(' ')} `
  if (WEST_BANK.test(sight) && text.includes(' west bank ')) return true
  const cityWords = new Set(words(city))
  const keys = words(sight).filter(w => w.length >= 3 && !GENERIC.has(w) && !cityWords.has(w))
  // "Luxor Temple": nothing but the city's name — the whole name must appear.
  if (keys.length === 0) return text.includes(` ${words(sight).join(' ')} `)
  return keys.some(k => have.includes(k))
}

/** The other stops a route names, beyond the hotel and the city. */
function extraStops(routeText: string, matched: number, city: string): number {
  const skip = new Set(['hotel', 'full', 'day', 'hr', 'hrs', 'with', 'visit', 'same', ...words(city)])
  return words(routeText).filter(w => !skip.has(w) && !GENERIC.has(w) && w.length >= 3).length - matched
}

/** The route for a day aboard in `city` that sightsees `sights`, or null. */
export function pickCruiseDayRoute(routes: readonly CityRoute[], city: string, sights: readonly string[]): RoutePick | null {
  if (!city) return null
  const inCity = routes.filter(r =>
    r.defaultArea
    && SIGHTSEEING_TYPES.has(String(r.service_type ?? ''))
    && sameCity(r.origin_city, city)
    && (!r.destination_city || sameCity(r.destination_city, city))
    && !NOT_SIGHTSEEING.test(r.name))
  // One entry per route name: the caller picks the vehicle.
  const byName = new Map<string, CityRoute>()
  for (const r of inCity) if (!byName.has(r.name)) byName.set(r.name, r)
  const want = [...new Set(sights.map(s => s.trim()).filter(Boolean))]

  if (want.length > 0) {
    let best: { r: CityRoute; covered: string[]; extra: number } | null = null
    for (const r of byName.values()) {
      const text = [r.name, ...(r.covers_sights ?? [])].join(' / ')
      const covered = want.filter(s => namesSight(text, s, city))
      if (covered.length === 0) continue
      const extra = extraStops(text, covered.length, city)
      const better = !best || covered.length > best.covered.length
        || (covered.length === best.covered.length && (extra < best.extra || (extra === best.extra && r.name.length < best.r.name.length)))
      if (better) {
        best = { r, covered, extra }
      }
    }
    if (best) return { name: best.r.name, how: 'sights', covered: best.covered, uncovered: want.filter(s => !best!.covered.includes(s)) }
  }

  for (const re of FULL_DAY) {
    // A full day IN the city, not a full day out to another place.
    const r = [...byName.values()].find(x => re.test(x.name) && !/west bank/i.test(x.name))
    if (r) return { name: r.name, how: 'full_day', covered: [], uncovered: want }
  }
  const dayTour = [...byName.values()].find(x => x.service_type === 'day_tour')
  if (dayTour) return { name: dayTour.name, how: 'full_day', covered: [], uncovered: want }
  return null
}
