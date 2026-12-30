// ============================================
// Typed passport numbers: how long they are kept
// ============================================
// Owner, 2026-12-30: 30 days after a trip ends, the passport number and expiry
// date typed for each traveller are deleted. The traveller and their name
// stay. (The scans go the day after the trip: traveller-documents.ts.)
//
// A booking with no end date is left alone: there is no day to count from.
// Run daily by /api/cron/purge-traveller-documents.

export const PASSPORT_DAYS_AFTER_TRIP = 30
const PAGE = 500

/** Trips that ended before this day are past the 30 days (YYYY-MM-DD). */
export function passportCutoff(today: string): string {
  const d = new Date(`${today.slice(0, 10)}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() - PASSPORT_DAYS_AFTER_TRIP)
  return d.toISOString().slice(0, 10)
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Db = { from: (table: any) => any }

/** Clears them. `error` is set when a read or a write failed; what was cleared before it is counted. */
export async function clearOldPassportDetails(db: Db, today: string): Promise<{ cleared: number; error: string | null }> {
  let cleared = 0
  for (;;) {
    const { data, error } = await db
      .from('booking_passengers')
      .select('id, bookings!inner(end_date)')
      .or('passport_number.not.is.null,passport_expiry.not.is.null')
      .lt('bookings.end_date', passportCutoff(today))
      .order('id')
      .limit(PAGE)
    if (error) return { cleared, error: error.message }
    const ids = ((data ?? []) as Array<{ id: string }>).map(r => r.id)
    for (let i = 0; i < ids.length; i += 50) {
      const batch = ids.slice(i, i + 50)
      const { error: failed } = await db.from('booking_passengers').update({ passport_number: null, passport_expiry: null }).in('id', batch)
      if (failed) return { cleared, error: failed.message }
      cleared += batch.length
    }
    if (ids.length < PAGE) return { cleared, error: null }
  }
}
