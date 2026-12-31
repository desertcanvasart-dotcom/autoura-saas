// ============================================
// Nights the parse could not give a bed — said, never silent
// ============================================
// ITN-S-2026-9303 (2026-12-09): the customer named the St Regis for two nights.
// It is not in Rates › Hotels, so the parse left both nights empty without a
// word, and the save then carried the last hotel's city forward. The customer
// was booking their own hotels, so the package should have been Tours only.
//
// Pure: the parse supplies what the AI read and what the grid picked.

import { ENGLISH, type Words } from '@/lib/i18n/core'
import { titleSaysAboard } from '@/lib/pricing/meal-cruise'

export interface NamedStay {
  /** The hotel as the customer wrote it. */
  name: string
  /** The trip's day numbers whose night is spent there. */
  nights: number[]
}

export interface HotelGapInput {
  /** Hotels the customer names for their nights. */
  named: NamedStay[]
  /** The customer says they book (or have) their own hotels. */
  ownHotels: boolean
  /** The chosen package sells hotels. */
  sellsHotels: boolean
  /** The chosen package sells a cruise (Cruise Only: every night on board). */
  sellsCruise?: boolean
  /** The package's name, for the notes. */
  packageName: string
  /** Rates › Hotels: every saved hotel's name. */
  catalog: string[]
  /** Each day of the trip, and whether a hotel or ship is picked for its night. */
  days: GapDay[]
}

export interface GapDay {
  dayNumber: number
  hasBed: boolean
  /** A cruise is picked on this day (the boarding day: the ship is priced once). */
  hasCruise?: boolean
  city?: string | null
  title?: string | null
}

// The towns a Nile cruise sleeps at.
const NILE_TOWNS = /\b(aswan|kom ombo|edfu|esna|luxor)\b/i

/**
 * The days whose night is aboard though no ship is picked on them: the ship
 * is priced on its boarding day, and the days after it in Nile towns, until a
 * hotel is picked again, sleep on board — or a day whose title says so.
 * "No hotel for nights 4, 5" on a cruise's own nights was wrong
 * (ITN-S-2026-4295, 2026-12-09).
 */
export function aboardDays(days: readonly GapDay[]): Set<number> {
  const out = new Set<number>()
  let sailing = false
  for (const d of [...days].sort((a, b) => a.dayNumber - b.dayNumber)) {
    if (d.hasCruise) { sailing = true; continue }
    if (d.hasBed) { sailing = false; continue }
    if (titleSaysAboard(d.title || '') || (sailing && NILE_TOWNS.test(d.city || ''))) out.add(d.dayNumber)
    else sailing = false
  }
  return out
}

// Words that say nothing about which hotel it is.
const FILLER = new Set(['the', 'a', 'an', 'and', 'by', 'of', 'at', 'in', 'hotel', 'hotels', 'resort', 'resorts', 'spa', 'suites', 'cairo', 'giza', 'luxor', 'aswan', 'hurghada', 'alexandria', 'egypt'])
const tokens = (s: string) => new Set(s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(w => w && !FILLER.has(w)))
const within = (a: Set<string>, b: Set<string>) => a.size > 0 && [...a].every(w => b.has(w))

/** Is this hotel name one of the saved hotels? Every telling word of one is in the other. */
export function inCatalog(name: string, catalog: readonly string[]): boolean {
  const mine = tokens(name)
  if (mine.size === 0) return true // nothing to tell it by: no warning
  return catalog.some(saved => {
    const theirs = tokens(saved)
    return within(mine, theirs) || within(theirs, mine)
  })
}


/** What to tell the operator about the trip's nights. */
export function hotelGapNotes(input: HotelGapInput, words: Words = ENGLISH): string[] {
  const { t } = words
  if (!input.sellsHotels) return offShipNights(input, words)
  const notes: string[] = []
  if (input.ownHotels) {
    notes.push(t('The customer seems to book their own hotels, but {package} sells hotels. If they do, choose Tours only, and the nights are left to them.', { package: input.packageName }))
  }
  const missing = input.named.filter(h => h.name.trim() && !inCatalog(h.name, input.catalog))
  const said = new Set<number>()
  for (const h of missing) {
    const nights = [...new Set(h.nights)].filter(n => Number.isInteger(n) && n > 0).sort((a, b) => a - b)
    nights.forEach(n => said.add(n))
    const vars = { hotel: h.name.trim(), nights: nights.join(', ') }
    notes.push([
      nights.length === 0 ? t('The customer names {hotel}, which is not in Rates › Hotels, so no hotel is priced there.', vars)
        : nights.length === 1 ? t('The customer names {hotel} for night {nights}, which is not in Rates › Hotels, so no hotel is priced there.', vars)
          : t('The customer names {hotel} for nights {nights}, which is not in Rates › Hotels, so no hotel is priced there.', vars),
      input.ownHotels ? t('Add it in Rates › Hotels, or pick another hotel.')
        : t('Add it in Rates › Hotels, or pick another hotel — or, if the customer books their own hotels, choose Tours only.'),
    ].join(' '))
  }
  // Every night but the last day's needs a bed.
  const ordered = [...input.days].sort((a, b) => a.dayNumber - b.dayNumber)
  const aboard = aboardDays(ordered)
  const empty = ordered.slice(0, -1).filter(d => !d.hasBed && !aboard.has(d.dayNumber) && !said.has(d.dayNumber)).map(d => d.dayNumber)
  if (empty.length > 0) notes.push(empty.length === 1
    ? t('No hotel is picked for night {nights}. Pick one on that day, or choose a package without hotels.', { nights: empty[0] })
    : t('No hotel is picked for nights {nights}. Pick one on those days, or choose a package without hotels.', { nights: empty.join(', ') }))
  return notes
}

/**
 * A cruise package without hotels (Cruise Only) prices every night on board.
 * A night the trip spends ashore — Abu Simbel before boarding in Aswan — had
 * no bed and no word (ITN-S-2026-1757, 2026-12-09). Said, with the package
 * that prices it.
 */
function offShipNights(input: HotelGapInput, { t }: Words): string[] {
  if (!input.sellsCruise) return []
  const ordered = [...input.days].sort((a, b) => a.dayNumber - b.dayNumber)
  const aboard = aboardDays(ordered)
  const ashore = ordered.slice(0, -1).filter(d => !d.hasBed && !aboard.has(d.dayNumber))
  if (ashore.length === 0) return []
  const where = ashore.map(d => `${d.dayNumber}${d.city ? ` (${d.city})` : ''}`).join(', ')
  return [ashore.length === 1
    ? t('{package} prices no hotels, but night {nights} is not on the ship. Choose Cruise + Land to price the hotel there.', { package: input.packageName, nights: where })
    : t('{package} prices no hotels, but nights {nights} are not on the ship. Choose Cruise + Land to price the hotel there.', { package: input.packageName, nights: where })]
}
