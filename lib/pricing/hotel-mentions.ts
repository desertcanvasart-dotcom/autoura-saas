// ============================================
// Which of the agency's hotels does the text name?
// ============================================
// The parser's AI picks a hotel id from a list. When the text names a hotel
// ("4-Day Stay at Marriott Mena House") the pick must be that hotel, whatever
// tier it is saved under — the AI used to see only the selected tier's
// hotels, and (until the form's name column was read) no names at all, so it
// took any hotel of the tier. This reads the names deterministically, so the
// code — not the model — decides when the text named a hotel.
//
// A hotel's name is matched on its distinctive part: brand and generic
// words are dropped ("Marriott Mena House" → "mena house"; "Steigenberger
// Nile Palace" → "nile palace"), and that phrase must appear as whole words.

const GENERIC = new Set([
  'hotel', 'hotels', 'resort', 'resorts', 'spa', 'the', 'and', '&', 'by', 'a', 'an', 'at', 'of',
  'suites', 'suite', 'inn', 'lodge', 'boutique', 'collection', 'luxury',
])

/** Chains whose name alone says nothing about which property it is. */
const BRANDS = new Set([
  'marriott', 'jw', 'hilton', 'doubletree', 'conrad', 'sheraton', 'westin', 'le', 'meridien', 'ritz', 'carlton',
  'four', 'seasons', 'intercontinental', 'crowne', 'plaza', 'holiday', 'kempinski', 'steigenberger', 'movenpick',
  'mövenpick', 'sofitel', 'novotel', 'ibis', 'pullman', 'fairmont', 'swissotel', 'hyatt', 'grand', 'regency',
  'radisson', 'blu', 'accor', 'oberoi', 'st', 'regis', 'renaissance', 'tolip', 'pyramisa', 'helnan', 'barcelo',
  'rixos', 'jaz', 'tui', 'concorde', 'sonesta', 'pickalbatros', 'albatros', 'kempinsky',
])

export const normaliseText = (s: string) =>
  ` ${String(s ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()} `

/** A word that says nothing about which property it is (generic or a chain's name). */
export const isFillerWord = (word: string): boolean => GENERIC.has(word) || BRANDS.has(word)

/**
 * Towns, which say where a hotel is, not which one: "Mövenpick Aswan Resort"
 * was matched by "Aswan" alone, so every trip that went to Aswan "named" it
 * and its Cairo nights were put there (ITN-S-2026-4295, 2026-12-09).
 */
const TOWNS = new Set([
  'cairo', 'giza', 'luxor', 'aswan', 'hurghada', 'alexandria', 'sharm', 'sheikh', 'dahab', 'siwa', 'fayoum',
  'gouna', 'makadi', 'safaga', 'marsa', 'alam', 'nuweiba', 'taba', 'edfu', 'esna', 'egypt', 'el',
])

/** A town's name: says where a hotel is, not which one. */
export const isTownWord = (word: string): boolean => TOWNS.has(word)

/** The words that identify this property, or '' when nothing distinctive is left. */
export function distinctiveHotelName(name: string): string {
  const words = normaliseText(name).trim().split(' ').filter(Boolean)
  const kept = words.filter(w => !GENERIC.has(w) && !BRANDS.has(w) && !TOWNS.has(w))
  const phrase = kept.join(' ')
  // One short word ("Grand", "Palace") would match half the itineraries.
  if (phrase.length >= 5) return phrase
  // Only a chain and a town ("Mövenpick Aswan"): the two together, as written.
  const named = words.filter(w => !GENERIC.has(w))
  return named.some(w => BRANDS.has(w)) && named.some(w => TOWNS.has(w)) && named.length >= 2 ? named.join(' ') : ''
}

export interface NamedHotel {
  id: string
  name: string
  city?: string | null
  tier?: string | null
}

/** The hotels whose distinctive name appears in the text. */
export function hotelsMentioned<T extends NamedHotel>(text: string, hotels: T[]): T[] {
  const haystack = normaliseText(text)
  return hotels.filter(h => {
    const phrase = distinctiveHotelName(h.name)
    return phrase !== '' && haystack.includes(` ${phrase} `)
  })
}

/** Cairo and Giza are one stay: a Giza hotel serves a day called "Cairo". */
const AREA: Record<string, string> = { giza: 'cairo' }
const area = (c: string) => { const n = normaliseText(c).trim(); return AREA[n] ?? n }
const sameCity = (a?: string | null, b?: string | null) =>
  !!a && !!b && area(a) === area(b)

/**
 * The hotel a day should have, given what the text named. Returns null when
 * the AI's pick already is a named hotel, or the text names none that fits.
 * Among rows of the named hotel, the selected tier's is preferred.
 */
export function namedHotelFor<T extends NamedHotel>(
  pickedId: string | null,
  dayCity: string | null | undefined,
  hotelsById: Map<string, T>,
  mentioned: T[],
  selectedTier: string,
): T | null {
  if (mentioned.length === 0) return null
  if (pickedId && mentioned.some(m => m.id === pickedId)) return null
  const picked = pickedId ? hotelsById.get(pickedId) ?? null : null
  // Same city as the AI's pick or the day (Giza counts as Cairo: Mena House
  // on a day the AI called "Cairo"). Never a hotel in another town: that put
  // an Aswan hotel on Cairo nights. A day of no known town takes a single
  // named hotel.
  const inCity = mentioned.filter(m => sameCity(m.city, picked?.city) || sameCity(m.city, dayCity))
  const distinct = new Set(mentioned.map(m => distinctiveHotelName(m.name)))
  const placeless = !dayCity && !picked?.city
  const pool = inCity.length > 0 ? inCity : placeless && distinct.size === 1 ? mentioned : []
  if (pool.length === 0) return null
  return pool.find(m => (m.tier ?? '') === selectedTier) ?? pool[0]
}
