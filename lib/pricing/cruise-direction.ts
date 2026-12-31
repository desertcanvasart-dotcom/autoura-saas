// ============================================
// Does a cruise day's text sail the way the priced ship sails?
// ============================================
// A cruise day's text comes from the brief, the parser or a day block; the
// ship comes from the Cruise row. Nothing tied the two: ITN-S-2026-7981 priced
// CROWN III Luxor → Aswan while day 5 read "continue sailing north toward
// Luxor" and day 3 "continue the round-trip cruise" (operator, 2026-12-05).
// The PDF and the share page print the text word for word.
//
// This reads each day that has a cruise picked, works out which way that
// ship sails from its embark and disembark ports, and says where the text
// claims the other way: "north" / "south" (or downstream / upstream, the
// Nile flowing north) next to a sailing word, sailing back toward the port the
// ship left from, or "round trip" on a one-way sailing. Ports it cannot place
// on the river, and a ship that starts and ends in one port, are left alone.

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'

export type Heading = 'north' | 'south'
const HEADING_WORDS: Record<Heading, string> = { north: msg('north'), south: msg('south') }

/** A picked ship's sailing, as the Rates hold it. */
export interface ShipSailing {
  name: string
  from: string | null
  to: string | null
}

export interface CruiseDirectionMismatch {
  dayNumber: number
  ship: string
  from: string
  to: string
  /** The way the ship sails. */
  heading: Heading
  /** What the text says, quoted. */
  said: string
  kind: 'heading' | 'back' | 'round_trip'
}

interface DayLike {
  dayNumber: number
  title?: string | null
  description?: string | null
  slots?: Array<{ slotId: string; selectedItems?: Array<{ rateId?: string | null }> }>
}

// South to north along the river (the Nile flows north): Lake Nasser below
// Aswan, then the Nile cruise ports up to Luxor and Dendera.
const RIVER: Array<[RegExp, number]> = [
  [/abu\s*simbel/, 0],
  [/aswan/, 1],
  [/kom\s*ombo/, 2],
  [/edfu/, 3],
  [/esna/, 4],
  [/luxor/, 5],
  [/dendera|qena/, 6],
]

/** Where a port sits along the river, south to north; null when it is not on it. */
export function riverPlace(city: string | null | undefined): number | null {
  const c = String(city ?? '').toLowerCase()
  for (const [re, at] of RIVER) if (re.test(c)) return at
  return null
}

/** Which way a sailing goes; null when its ports cannot be placed or are one port. */
export function sailingHeading(from: string | null | undefined, to: string | null | undefined): Heading | null {
  const a = riverPlace(from)
  const b = riverPlace(to)
  if (a === null || b === null || a === b) return null
  return b > a ? 'north' : 'south'
}

const SAILING = String.raw`\b(?:sail\w*|cruis\w*|continu\w*|head\w*|travel\w*|journey\w*|voyage\w*)\b`
// Within one clause after the sailing word.
const NEAR = String.raw`[^.!?;\n]{0,40}?`

function headingClaims(text: string): Array<{ heading: Heading; said: string; start: number; end: number }> {
  const out: Array<{ heading: Heading; said: string; start: number; end: number }> = []
  const patterns: Array<[RegExp, Heading]> = [
    [new RegExp(`${SAILING}${NEAR}\\b(?:north(?:ward|wards)?|downstream)\\b`, 'gi'), 'north'],
    [new RegExp(`${SAILING}${NEAR}\\b(?:south(?:ward|wards)?|upstream)\\b`, 'gi'), 'south'],
    [/\b(?:northbound|downstream)\b/gi, 'north'],
    [/\b(?:southbound|upstream)\b/gi, 'south'],
  ]
  for (const [re, heading] of patterns) {
    for (const m of text.matchAll(re)) out.push({ heading, said: m[0], start: m.index ?? 0, end: (m.index ?? 0) + m[0].length })
  }
  return out
}

/**
 * The cruise days whose text sails another way than the priced ship.
 * `ships` maps a cruise rate id (the Cruise row's pick) to its sailing.
 */
export function cruiseDirectionMismatches(
  days: readonly DayLike[],
  ships: ReadonlyMap<string, ShipSailing>,
): CruiseDirectionMismatch[] {
  const out: CruiseDirectionMismatch[] = []
  for (const day of days) {
    const pick = day.slots?.find(s => s.slotId === 'cruise')?.selectedItems?.[0]?.rateId
    const ship = pick ? ships.get(pick) : undefined
    if (!ship?.from || !ship.to) continue
    const heading = sailingHeading(ship.from, ship.to)
    if (!heading) continue
    const text = [day.title, day.description].filter(Boolean).join('. ')
    const base = { dayNumber: day.dayNumber, ship: ship.name, from: ship.from, to: ship.to, heading }
    // One report per stretch of text: "sailing north toward Luxor" is one slip.
    const taken: Array<[number, number]> = []
    const add = (said: string, start: number, kind: CruiseDirectionMismatch['kind']) => {
      const end = start + said.length
      if (taken.some(([a, b]) => start < b && a < end)) return
      taken.push([start, end])
      out.push({ ...base, said: said.trim(), kind })
    }

    for (const claim of headingClaims(text)) if (claim.heading !== heading) add(claim.said, claim.start, 'heading')

    // Sailing back toward the port the ship left from.
    const back = new RegExp(`${SAILING}${NEAR}\\b(?:toward|towards|back to)\\s+([A-Za-z][A-Za-z ]{1,20})`, 'gi')
    for (const m of text.matchAll(back)) {
      const at = riverPlace(m[1])
      if (at !== null && at === riverPlace(ship.from)) add(m[0], m.index ?? 0, 'back')
    }

    for (const m of text.matchAll(/\bround[- ]trip\b/gi)) add(m[0], m.index ?? 0, 'round_trip')
  }
  return out
}

/** "Day 5 says “continue sailing north”, but CROWN III sails Luxor → Aswan (south)." */
export function directionLine(m: CruiseDirectionMismatch, { t }: Words = ENGLISH): string {
  const vars = { day: m.dayNumber, said: m.said, ship: m.ship, from: m.from, to: m.to, heading: t(HEADING_WORDS[m.heading]) }
  return m.kind === 'round_trip'
    ? t('Day {day} calls it a round trip, but {ship} sails {from} → {to} ({heading}).', vars)
    : t('Day {day} says “{said}”, but {ship} sails {from} → {to} ({heading}).', vars)
}
