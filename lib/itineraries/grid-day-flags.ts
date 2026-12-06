// ============================================
// What a Pricing Grid day says is included — from what it sold
// ============================================
// The grid's save never wrote itinerary_days.hotel_included / lunch_included /
// dinner_included, so every saved day took the columns' defaults: "Hotel
// included" on a day trip with no hotel, and "lunch not included" on a day
// whose lunch was priced (live ITN-S-2026-5615, 2026-12-06). The client's trip
// page and the PDFs read these flags.
//
// Each flag now follows the day's sold lines:
//   · hotel   — a hotel or a cruise night is sold that day;
//   · lunch / dinner — a meal line names it ("Lunch - Duka (Aswan)").
//
// A Day Trips quote has no night at all: the traveller sleeps in their own
// hotel, so no day of it names an overnight city.
//
// Pure: the save route and the tests share it.

export interface GridDayFlags {
  hotel_included: boolean
  lunch_included: boolean
  dinner_included: boolean
}

/** The day's flags, from the items each slot sold (`soldNames(slotId)`). */
export function gridDayFlags(soldNames: (slotId: string) => readonly string[]): GridDayFlags {
  const meals = soldNames('meals')
  return {
    hotel_included: soldNames('accommodation').length > 0 || soldNames('cruise').length > 0,
    lunch_included: meals.some(n => /\blunch\b/i.test(n)),
    dinner_included: meals.some(n => /\bdinner\b/i.test(n)),
  }
}

/** A Day Trips quote names no overnight city; any other keeps the resolved one. */
export function gridOvernightCity(packageType: unknown, resolved: string | null | undefined): string | null {
  return packageType === 'day-trips' ? null : (resolved ?? null)
}
