// A trip whose first day is over is not booked (owner, 2026-12-27). Four open
// quotes carried last year's dates, and Accept books by itself: the wrong year
// would have become a booking, its deposit and its supplier requests. A trip
// that starts today can still be booked. Both dates are YYYY-MM-DD; `today` is
// the company's own.

import { formatDateOnly } from '@/lib/date-utils'

/** Why it cannot be booked, or null when it can. */
export function pastTripProblem(startDate: string, today: string): string | null {
  const start = startDate.slice(0, 10)
  return start < today ? `The trip's first day, ${formatDateOnly(start)}, is in the past. Correct the trip's dates first` : null
}
