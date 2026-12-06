// ============================================
// Requests that have gone quiet
// ============================================
// No message, quote or other step for 21 days. Nothing is closed by itself
// (docs/plans/SALES-BOARD.md §4): the board lists them so several can be
// closed together.

import type { CaseFacts } from './stage'

export const QUIET_DAYS = 21
export const quietCutoff = (now: Date) => new Date(now.getTime() - QUIET_DAYS * 864e5)

/** What happened since the cutoff that the card's own facts do not show. */
export interface RecentSteps {
  /** Clients we wrote to, or whose itinerary was worked on. */
  clients: ReadonlySet<string>
  /** Cases somebody assigned or reopened. */
  cases: ReadonlySet<string>
}

/** The last thing that happened, when that was before the cutoff; null when the request is alive, booked or closed. */
export function quietSince(c: CaseFacts, recent: RecentSteps, now: Date): string | null {
  if (c.booking || c.closed_as || recent.clients.has(c.client_id) || recent.cases.has(c.id)) return null
  const steps = [
    c.opened_at, c.first_reply_at, c.last_inbound_at, c.manual_quoted_at,
    ...c.quotes.flatMap(q => [q.created_at, q.sent_at, q.viewed_at, q.declined_at]),
  ].flatMap(s => (s ? [new Date(s).getTime()] : []))
  const last = Math.max(...steps)
  return last < quietCutoff(now).getTime() ? new Date(last).toISOString() : null
}
