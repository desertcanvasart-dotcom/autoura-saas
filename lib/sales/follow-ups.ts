// ============================================
// Does following up bring customers back?
// ============================================
// Reports > Analytics (docs/plans/ENQUIRY-AGENT.md, stage C). Counted from
// the messages themselves, whoever wrote them, so it also shows the time
// before the agent. A request counts once: the first time the customer was
// silent for 3 days after we wrote. Pure.

import { FOLLOW_UP_AFTER_DAYS } from '@/lib/enquiries/step'

const DAY = 864e5
export const SILENT_DAYS = FOLLOW_UP_AFTER_DAYS[0]
/** An answer later than this is not counted as an answer to the follow-up. */
export const ANSWER_WITHIN_DAYS = 14
/** A message this close to the moment an agent's was sent is the agent's. */
const SAME_MESSAGE = 10 * 60_000

export interface Talked {
  /** Every message of the request, and the quotes and plans sent, in ms. */
  events: ReadonlyArray<{ at: number; us: boolean }>
  bookedAt: number | null
  closedAt: number | null
  /** When something an agent wrote or proposed went out to this customer. */
  byAgent: readonly number[]
}

export interface Silence { due: number; followedAt: number | null; agent: boolean; answered: boolean; booked: boolean; waiting: boolean }

/** The first time they were silent for 3 days; null when it never happened. */
export function firstSilence(t: Talked, now: number): Silence | null {
  const events = [...t.events].sort((a, b) => a.at - b.at)
  // What follows a booking or a closed card is not about winning the request.
  const end = Math.min(now, t.bookedAt ?? Infinity, t.closedAt ?? Infinity)
  for (const [i, e] of events.entries()) {
    const due = e.at + SILENT_DAYS * DAY
    if (!e.us || due > end || (events[i + 1] && events[i + 1].at < due)) continue
    const next = events[i + 1]
    const followedAt = next?.us && next.at <= end ? next.at : null
    const from = followedAt ?? due
    const answered = events.some(x => !x.us && x.at >= from && x.at - from <= ANSWER_WITHIN_DAYS * DAY)
    const booked = t.bookedAt !== null
    return {
      due, followedAt, answered, booked,
      agent: followedAt !== null && t.byAgent.some(a => Math.abs(a - followedAt) <= SAME_MESSAGE),
      waiting: !answered && !booked && t.closedAt === null && now - from < ANSWER_WITHIN_DAYS * DAY,
    }
  }
  return null
}

export interface Group { requests: number; answered: number; booked: number; /** Too early to say. */ waiting: number }
export interface FollowUpReport { followed: Group; notFollowed: Group; byAgent: Group }

export function summariseFollowUps(requests: readonly Talked[], from: Date, now: Date): FollowUpReport {
  const silent = requests.map(r => firstSilence(r, now.getTime())).filter((s): s is Silence => s !== null && s.due >= from.getTime())
  const group = (list: Silence[]): Group => ({
    requests: list.length, answered: list.filter(s => s.answered).length, booked: list.filter(s => s.booked).length, waiting: list.filter(s => s.waiting).length,
  })
  return {
    followed: group(silent.filter(s => s.followedAt !== null)),
    notFollowed: group(silent.filter(s => s.followedAt === null)),
    byAgent: group(silent.filter(s => s.agent)),
  }
}

/** Still silent, still open and nobody wrote again: the ones to write to, longest silence first. */
export function customersToWrite<C extends { client_id: string; client_name: string | null }>(cases: readonly C[], talks: readonly Talked[], from: Date, now: Date): Array<{ clientId: string; name: string; silentSince: string }> {
  return cases.flatMap((c, i) => {
    const s = firstSilence(talks[i], now.getTime())
    if (!s || s.due < from.getTime() || s.followedAt !== null || s.booked || talks[i].closedAt !== null) return []
    // They may have come back later than an answer is counted.
    const last = talks[i].events.reduce((a, b) => (b.at > a.at ? b : a))
    return last.us ? [{ clientId: c.client_id, name: c.client_name || 'No name', silentSince: new Date(last.at).toISOString() }] : []
  }).sort((a, b) => a.silentSince.localeCompare(b.silentSince))
}
