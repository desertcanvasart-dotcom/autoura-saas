// ============================================
// Retries, giving up, and switching a receiver off
// ============================================
// Pure, so the numbers are tested and stated in one place.

/** Wait before retry N (after the Nth failed attempt). */
export const RETRY_DELAYS_SECONDS = [60, 5 * 60, 30 * 60, 2 * 3600, 6 * 3600, 12 * 3600, 24 * 3600] as const
/** First attempt + one per delay; after that the delivery is dead. */
export const MAX_ATTEMPTS = RETRY_DELAYS_SECONDS.length + 1

/** A subscription is switched off after this many failures in a row… */
export const DISABLE_AFTER_FAILURES = 50
/** …or when nothing has been delivered for this long since it started failing. */
export const DISABLE_AFTER_FAILING_HOURS = 24

/** How long events and their deliveries are kept (D8). */
export const KEEP_EVENTS_DAYS = 30

/** After `attemptsSoFar` failed attempts (counting this one): dead, or when to retry. */
export function nextAttempt(attemptsSoFar: number, now: Date): { dead: true } | { dead: false; at: Date } {
  if (attemptsSoFar >= MAX_ATTEMPTS) return { dead: true }
  const delay = RETRY_DELAYS_SECONDS[Math.max(0, attemptsSoFar - 1)]
  return { dead: false, at: new Date(now.getTime() + delay * 1000) }
}

export function shouldDisable(consecutiveFailures: number, failingSince: string | null, now: Date): string | null {
  if (consecutiveFailures >= DISABLE_AFTER_FAILURES) {
    return `${consecutiveFailures} deliveries in a row failed`
  }
  if (failingSince && now.getTime() - new Date(failingSince).getTime() >= DISABLE_AFTER_FAILING_HOURS * 3600_000) {
    return `nothing delivered for ${DISABLE_AFTER_FAILING_HOURS} hours`
  }
  return null
}
