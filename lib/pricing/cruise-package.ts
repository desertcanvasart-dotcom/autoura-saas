// ============================================
// A programme's sailings: runs of consecutive nights aboard
// ============================================
// Used to narrow a cruise's ships to the sailing's real length. (The cruise
// transport packages this once matched were removed 2026-12-05: city day-tour
// rates price the days aboard; see lib/pricing/cruise-stops.)
//
// Pure and import-free.

export interface SailingDay { day: number; accommodation_type?: string | null }

export interface Sailing {
  /** Nights aboard. */
  nights: number
  /** Days from boarding to leaving the ship: nights + 1. */
  durationDays: number
  /** The day numbers spent aboard (one per night), in order. */
  nightDays: number[]
  /** The day the party leaves the ship, when the programme has one. */
  disembarkDay: number | null
}

/** Every sailing in the programme, in order. */
export function cruiseSailings(days: readonly SailingDay[]): Sailing[] {
  const sailings: Sailing[] = []
  let run: number[] = []
  const close = (nextIndex: number) => {
    if (run.length === 0) return
    const after = days[nextIndex]
    sailings.push({ nights: run.length, durationDays: run.length + 1, nightDays: run, disembarkDay: after ? after.day : null })
    run = []
  }
  days.forEach((d, i) => {
    if (d.accommodation_type === 'cruise') run.push(d.day)
    else close(i)
  })
  close(days.length)
  return sailings
}
