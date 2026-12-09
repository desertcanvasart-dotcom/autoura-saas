// ============================================
// A dinner cruise is a meal, not a night aboard
// ============================================
// "Sunset Nile Dinner Cruise" in Cairo is a restaurant on a boat: it is
// priced from Rates › Meals and the party sleeps in its hotel. The Pricing
// Grid read any day whose title said "cruise" as a day on a Nile cruise ship
// and hid its restaurants, hotel, experiences and boat rides (ITN-S-2026-9303,
// 2026-12-09). The parser and the request reading are told the same.
//
// Pure: the grid, the map and the tests share it.

/** A cruise for a meal or a short outing: dinner, lunch or sunset cruise, a felucca. */
export const MEAL_CRUISE = /\b(dinner|lunch|brunch|sunset|evening)\s+(on\s+the\s+)?(nile\s+)?cruise\b|\bcruise\s+(dinner|lunch)\b|\bfelucca\b/i

/** Words that say the party is on a ship that day (the grid's words since its start). */
const ABOARD_WORDS = /cruis|sailing|on board/i

/**
 * Does this title say the party is on a cruise ship that day? A dinner or
 * sunset cruise does not, and neither does a felucca ride.
 */
export function titleSaysAboard(title: string | null | undefined): boolean {
  const t = String(title ?? '')
  if (!ABOARD_WORDS.test(t)) return false
  // Take the meal cruise out, then look again: "Sailing to Edfu, sunset
  // felucca" is still a day aboard.
  const rest = t.replace(new RegExp(MEAL_CRUISE.source, 'gi'), ' ')
  return ABOARD_WORDS.test(rest)
}
