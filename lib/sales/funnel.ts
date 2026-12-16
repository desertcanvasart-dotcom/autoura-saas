// ============================================
// How far requests get, and why they are lost
// ============================================
// Reports > Analytics (docs/plans/SALES-BOARD.md, stage C). Uses the board's
// own rules (stageOf), so the report cannot disagree with the board.

import { stageOf, type CaseFacts } from './stage'

export const STEPS = ['asked', 'answered', 'quoted', 'booked', 'deposit'] as const
export type Step = (typeof STEPS)[number]

/** The furthest step a request reached, whether or not it was lost afterwards. */
export function furthestStep(c: CaseFacts, today: string): Step {
  // A cancelled booking was still a booking; whether its deposit came in is not known here.
  if (c.booking) return ['pending_deposit', 'cancelled'].includes(c.booking.status) ? 'booked' : 'deposit'
  const stage = stageOf({ ...c, closed_as: null }, today)
  // A plan sent (no price yet) is an answer, not a quote.
  return stage === 'quoted' ? 'quoted' : stage === 'in_conversation' || stage === 'plan_sent' ? 'answered' : 'asked'
}

export interface SalesReport {
  /** Requests first asked in the period that got to each step or beyond. */
  steps: Array<{ step: Step; count: number }>
  stillOpen: number
  notEnquiries: number
  /** Closed as lost in the period, whenever they asked. */
  lost: { total: number; reasons: Array<{ reason: string; count: number; quoted: number }> }
}

export function summariseSales(cases: readonly CaseFacts[], from: Date, today: string): SalesReport {
  const since = (iso: string | null) => iso != null && new Date(iso).getTime() >= from.getTime()
  const asked = cases.filter(c => since(c.opened_at))
  const real = asked.filter(c => c.closed_as !== 'not_enquiry')
  const reached = real.map(c => STEPS.indexOf(furthestStep(c, today)))

  const reasons = new Map<string, { count: number; quoted: number }>()
  const lost = cases.filter(c => c.closed_as === 'lost' && since(c.closed_at))
  for (const c of lost) {
    const key = c.lost_reason ?? 'other'
    const r = reasons.get(key) ?? { count: 0, quoted: 0 }
    r.count++
    if (STEPS.indexOf(furthestStep(c, today)) >= STEPS.indexOf('quoted')) r.quoted++
    reasons.set(key, r)
  }
  return {
    steps: STEPS.map((step, i) => ({ step, count: reached.filter(r => r >= i).length })),
    stillOpen: real.filter(c => ['new', 'in_conversation', 'plan_sent', 'quoted'].includes(stageOf(c, today))).length,
    notEnquiries: asked.length - real.length,
    lost: {
      total: lost.length,
      reasons: [...reasons].map(([reason, r]) => ({ reason, ...r })).sort((a, b) => b.count - a.count || a.reason.localeCompare(b.reason)),
    },
  }
}
