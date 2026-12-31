// ============================================
// A ship whose price includes the sightseeing
// ============================================
// Owner, 2026-12-30: a ship marked "sightseeing included" covers everything
// for the visits: the tickets, the transport and the guide. Until then the
// mark only showed a note, and all three were charged on top of the ship.
//
// It covers the days with a night aboard. It does not cover getting to the
// ship or away from it: the airport transfer, the station, the one-way road
// between cities and the car to a dinner are still charged. Nor the agency's
// own guide who travels the whole trip ("throughout"): that guide is chosen on
// purpose and paid for every day.
//
// The rule in one place for the tour engine and the Quote Builder. Pure.

import { ENGLISH, type Words } from '@/lib/i18n/core'

/** Cars that take the party to see something, not from one place to another. */
const SIGHTSEEING_CARS = new Set(['day_tour', 'half_day', 'long_day_tour', 'multi_day', 'intercity_day_trip', 'sound_light'])

/** Is this car for visits? `coversSights`: the sights its card names. */
export const isSightseeingCar = (serviceType: string | null | undefined, coversSights?: readonly string[] | null): boolean =>
  SIGHTSEEING_CARS.has(String(serviceType ?? '').trim().toLowerCase()) || (coversSights?.length ?? 0) > 0

const joined = (parts: readonly string[], { t }: Words) =>
  parts.length > 1 ? t('{list} and {last}', { list: parts.slice(0, -1).join(', '), last: parts[parts.length - 1] }) : parts[0] ?? ''

/** "MS Example’s price includes the sightseeing, so the tickets and the guide are not charged again." */
export function shipCoversMessage(shipName: string, takenOut: readonly string[], words: Words = ENGLISH): string {
  const { t } = words
  const plural = takenOut.length > 1 || takenOut[0] === 'the tickets'
  const vars = { ship: shipName || t('The ship'), list: joined(takenOut.map(w => t(w)), words) }
  return plural
    ? t('{ship}’s price includes the sightseeing, so {list} are not charged again.', vars)
    : t('{ship}’s price includes the sightseeing, so {list} is not charged again.', vars)
}
