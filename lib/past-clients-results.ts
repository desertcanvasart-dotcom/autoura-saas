// ============================================
// Does writing to past clients bring them back?
// ============================================
// Reports > Analytics (docs/plans/PAST-CLIENT-AGENT.md, stage C). Everyone
// written to in the period, by a person ("I wrote to them") or by an
// approved agent email, and what followed: an answer within 30 days, a new
// request, a booking, or "don't write again". Pure.

const DAY = 864e5
/** An answer later than this is not counted as an answer to our email. */
export const ANSWER_WITHIN_DAYS = 30
/** A new request or booking this long after is still counted. */
export const COUNT_FOR_DAYS = 180
/** An agent's email and the "written to" time it sets are this close. */
const SAME_EMAIL = 10 * 60_000

export interface WrittenTo {
  clientId: string
  writtenAt: number
  /** When approved agent emails to this client went out. */
  agentSent: readonly number[]
  /** When the client wrote to us (WhatsApp or email). */
  theyWrote: readonly number[]
  /** When a request of theirs was opened. */
  requests: readonly number[]
  /** When a booking of theirs (not cancelled) was made. */
  bookings: readonly number[]
  stoppedAt: number | null
}

export interface ResultGroup { written: number; answered: number; enquired: number; booked: number; stopped: number; /** Written less than 30 days ago with no answer yet. */ waiting: number }
export interface PastClientResults { all: ResultGroup; byAgent: ResultGroup }

const after = (list: readonly number[], from: number, days: number) => list.some(t => t >= from && t - from <= days * DAY)

export function outcome(w: WrittenTo, now: number) {
  const answered = after(w.theyWrote, w.writtenAt, ANSWER_WITHIN_DAYS)
  const enquired = after(w.requests, w.writtenAt, COUNT_FOR_DAYS)
  const booked = after(w.bookings, w.writtenAt, COUNT_FOR_DAYS)
  return {
    agent: w.agentSent.some(a => Math.abs(a - w.writtenAt) <= SAME_EMAIL),
    answered, enquired, booked,
    stopped: w.stoppedAt !== null && w.stoppedAt >= w.writtenAt,
    waiting: !answered && !enquired && !booked && now - w.writtenAt < ANSWER_WITHIN_DAYS * DAY,
  }
}

export function summarisePastClients(list: readonly WrittenTo[], now: number): PastClientResults {
  const done = list.map(w => outcome(w, now))
  const group = (xs: typeof done): ResultGroup => ({
    written: xs.length,
    answered: xs.filter(x => x.answered).length,
    enquired: xs.filter(x => x.enquired).length,
    booked: xs.filter(x => x.booked).length,
    stopped: xs.filter(x => x.stopped).length,
    waiting: xs.filter(x => x.waiting).length,
  })
  return { all: group(done), byAgent: group(done.filter(x => x.agent)) }
}
