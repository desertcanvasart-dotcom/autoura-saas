// ============================================
// The morning bell: what is new since yesterday
// ============================================
// One bell per person per morning, never one per problem, and none when
// nothing changed. "New" is a problem that was not there, one that became
// late, or one that grew. Pure, so the rule can be tested.

import { isProblem, type TripCheck, type TripCheckType } from '@/lib/trip-check/rules'
import { checkText } from '@/lib/trip-check/text'

export type SeenProblems = Partial<Record<TripCheckType, { state: 'due' | 'late'; count: number }>>

export function problemsOf(checks: readonly TripCheck[]): SeenProblems {
  const out: SeenProblems = {}
  for (const c of checks) if (isProblem(c)) out[c.type] = { state: c.state as 'due' | 'late', count: Number(c.detail.count) || 0 }
  return out
}

export function newsSince(before: SeenProblems, checks: readonly TripCheck[]): TripCheck[] {
  return checks.filter(c => {
    if (!isProblem(c)) return false
    const was = before[c.type]
    return !was || (c.state === 'late' && was.state !== 'late') || (Number(c.detail.count) || 0) > was.count
  }).sort((a, z) => Number(z.state === 'late') - Number(a.state === 'late'))
}

export interface TripNews { bookingId: string; label: string; news: TripCheck[] }

const TRIPS_SHOWN = 3
const LINES_SHOWN = 2

/** The bell for one person: every trip of theirs with something new. */
export function morningBell(trips: readonly TripNews[]): { title: string; message: string; link: string } {
  const late = trips.reduce((n, t) => n + t.news.filter(c => c.state === 'late').length, 0)
  const all = trips.reduce((n, t) => n + t.news.length, 0)
  const ordered = [...trips].sort((a, z) => Number(z.news[0]?.state === 'late') - Number(a.news[0]?.state === 'late'))
  const lines = ordered.slice(0, TRIPS_SHOWN).map(t => {
    const more = t.news.length - LINES_SHOWN
    return `${t.label}: ${t.news.slice(0, LINES_SHOWN).map(c => checkText(c.type, c.detail)).join('; ')}${more > 0 ? `; and ${more} more` : ''}`
  })
  const rest = trips.length - TRIPS_SHOWN
  if (rest > 0) lines.push(`And ${rest} more trip${rest === 1 ? '' : 's'}`)
  return {
    title: `Trip check: ${all} ${all === 1 ? 'thing' : 'things'} to do${late ? `, ${late} late` : ''}`,
    message: lines.join('\n'),
    link: trips.length === 1 ? `/bookings/${trips[0].bookingId}` : '/dashboard',
  }
}
