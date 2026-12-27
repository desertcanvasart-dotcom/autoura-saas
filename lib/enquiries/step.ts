// ============================================
// What an enquiry needs next
// ============================================
// docs/plans/ENQUIRY-AGENT.md (owner, 2026-12-17). Between the first
// reply and the booking, a request needs somebody when the customer waits for
// us too long, or when we wrote and they went silent. Worked out from the
// sales board's own facts, so the two never disagree. Pure.

import { latenessOf, type WorkingHours } from '@/lib/sales/working-hours'
import { stageOf, wasSent, waitingSince, type CaseFacts } from '@/lib/sales/stage'
import { quietCutoff } from '@/lib/sales/quiet'

/** Silence before the first and the second follow-up, in days. There is no third. */
export const FOLLOW_UP_AFTER_DAYS = [3, 7] as const
/** Our messages closer together than this are one time we wrote. */
const SAME_TOUCH_HOURS = 20

export interface Talk {
  /** The customer's last message on any channel. */
  lastInbound: string | null
  /** When we wrote after that: messages, quotes and plans, in any order. */
  ours: readonly string[]
  blocked: boolean
  /** They asked us to stop writing, and have not written since. */
  stopped?: boolean
}

export type EnquiryStep =
  | { do: 'answer'; key: string; since: string }
  | { do: 'quote'; key: string; since: string }
  | { do: 'follow_up'; key: string; number: 1 | 2; since: string }

export interface Clock { now: Date; today: string; timeZone: string; hours: WorkingHours }

const ms = (s: string) => new Date(s).getTime()

/** How many separate times we wrote, and the last one. */
export function touches(ours: readonly string[]): { count: number; last: number | null } {
  let count = 0
  let last: number | null = null
  for (const t of ours.map(ms).filter(Number.isFinite).sort((a, b) => a - b)) {
    if (last === null || t - last >= SAME_TOUCH_HOURS * 3_600_000) count++
    last = t
  }
  return { count, last }
}

/** When the quotes and plans of a request went out. They may not be in the inbox. */
export const sentSteps = (c: CaseFacts): string[] =>
  [c.manual_quoted_at, c.plan?.sent_at, ...c.quotes.filter(wasSent).map(q => q.sent_at)].filter((s): s is string => !!s)

/** A website request is ready to price for this long; after that the conversation has moved on. */
const QUOTE_WITHIN_DAYS = 7
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

/** Everything a quote needs was on the website's form: one day, the adults, and (checked by the caller) a saved day tour. */
export function readyToQuote(c: CaseFacts, clock: Pick<Clock, 'now' | 'today'>): boolean {
  const q = c.enquiry
  if (!q?.tour || c.quotes.length || c.manual_quoted_at || c.plan) return false
  const { from, to } = q.dates ?? {}
  return !!from && ISO_DAY.test(from) && from > clock.today && (!to || to === from)
    && !((q.children ?? 0) > 0) && (q.adults ?? q.travellers ?? 0) > 0
    && clock.now.getTime() - ms(q.at) < QUOTE_WITHIN_DAYS * 864e5
}

/** null: nothing for anybody to do now. `savedTour`: the website request names a tour the engine can price. */
export function enquiryStep(c: CaseFacts, talk: Talk, clock: Clock, savedTour = false): EnquiryStep | null {
  const stage = stageOf(c, clock.today)
  if (!['new', 'in_conversation', 'plan_sent', 'quoted'].includes(stage) || talk.blocked || talk.stopped) return null
  // They said yes: booking them is a person's next step, not a follow-up.
  if (c.quotes.some(q => q.status === 'accepted') || c.plan?.answer === 'agreed') return null
  // Before the reply: the price is the best answer, and it takes a person's approval.
  if (savedTour && readyToQuote(c, clock)) return { do: 'quote', key: `quote:${c.enquiry!.id}`, since: c.enquiry!.at }

  const { count, last } = touches(talk.ours)
  const quiet = quietCutoff(clock.now).getTime()
  if (last === null) {
    const since = waitingSince(c, stage)
    if (!since || Math.max(ms(since), talk.lastInbound ? ms(talk.lastInbound) : 0) < quiet) return null
    return latenessOf(since, clock.now, clock.hours, clock.timeZone) === 'red' ? { do: 'answer', key: `answer:${ms(since)}`, since } : null
  }

  // "Not for me", or changes asked for: there is nothing to remind them of.
  if (c.quotes.some(q => q.declined_at || q.status === 'rejected') || c.plan?.answer === 'changes') return null
  if (last < quiet || count > FOLLOW_UP_AFTER_DAYS.length) return null
  if (clock.now.getTime() - last < FOLLOW_UP_AFTER_DAYS[count - 1] * 864e5) return null
  const since = new Date(last).toISOString()
  return { do: 'follow_up', key: `follow_up:${count}:${talk.lastInbound ? ms(talk.lastInbound) : c.id}`, number: count as 1 | 2, since }
}
