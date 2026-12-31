// ============================================
// Which column a sales case is in
// ============================================
// Never stored: worked out each time from the quote, the booking and the
// messages (docs/plans/SALES-BOARD.md §3), so the board cannot disagree with
// them and nobody can drag a card to "Confirmed" without a deposit.

import { msg } from '@/lib/i18n/core'

export const COLUMNS = ['new', 'in_conversation', 'plan_sent', 'quoted', 'waiting_deposit', 'confirmed', 'travelling', 'completed'] as const
export type Column = (typeof COLUMNS)[number]
/** The closed list: lost and not_enquiry by staff, cancelled with its booking. */
export type Stage = Column | 'lost' | 'not_enquiry' | 'cancelled'

export const STAGE_LABEL: Record<Stage, string> = {
  new: msg('New'),
  in_conversation: msg('In conversation'),
  plan_sent: msg('Plan sent'),
  quoted: msg('Quoted'),
  waiting_deposit: msg('Waiting for deposit'),
  confirmed: msg('Confirmed'),
  travelling: msg('Travelling'),
  completed: msg('Completed'),
  lost: msg('Lost'),
  not_enquiry: msg('Not an enquiry'),
  cancelled: msg('Booking cancelled'),
}

/** What "Not an enquiry" was (migration 515): a fixed list, unlike the lost reasons. */
export const NOT_ENQUIRY = { supplier: msg('Supplier or partner'), job_seeker: msg('Job seeker'), spam: msg('Spam'), other: msg('Something else') } as const
export type NotEnquiry = keyof typeof NOT_ENQUIRY

/** Why a request was closed, in words; null when nothing was said. */
export function closedReason(closedAs: unknown, reason: unknown, lostLabel: (key: string) => string, t: (english: string) => string = s => s): string | null {
  if (typeof reason !== 'string' || !reason) return null
  return t(closedAs === 'not_enquiry' ? NOT_ENQUIRY[reason as NotEnquiry] ?? reason : lostLabel(reason))
}

export interface QuoteFacts {
  id: string
  number: string | null
  status: string
  total: number | null
  currency: string | null
  travellers: number | null
  created_at: string
  sent_at: string | null
  viewed_at: string | null
  declined_at: string | null
  decline_reason: string | null
  /** Another version of the same trip: the main quote it belongs to, and what is different (517). */
  variant_of?: string | null
  variant_choices?: unknown
}

export interface BookingFacts {
  id: string
  number: string | null
  status: string
  trip_name: string | null
  start_date: string
  end_date: string
  travellers: number | null
  total: number | null
  currency: string | null
  cancellation_reason: string | null
}

export interface ItineraryFacts {
  id: string
  status: string | null
  trip_name: string | null
  start_date: string | null
  end_date: string | null
  travellers: number | null
}

export interface EnquiryFacts {
  id: string
  tour: string | null
  dates: { from?: string; to?: string; month?: string } | null
  travellers: number | null
  adults: number | null
  children: number | null
  page: string | null
  message: string | null
  at: string
}

export interface BriefFacts {
  id: string
  dates: string | null
  travellers: number | null
  days: number | null
  destinations: unknown
  summary: string | null
  at: string
}

/** The request's newest trip plan (migration 529); no price. */
export interface PlanFacts {
  id: string
  name: string
  status: string
  chosen_option: number | null
  options: number
  sent_at: string | null
  answer: 'agreed' | 'changes' | null
}

/** One row of sales_board_cards() (migration 507). */
export interface CaseFacts {
  id: string
  client_id: string
  client_name: string | null
  opened_at: string
  source: string
  assigned_to: string | null
  first_reply_at: string | null
  manual_quote_amount: number | null
  manual_quote_currency: string | null
  manual_quoted_at: string | null
  closed_as: string | null
  closed_at: string | null
  lost_reason: string | null
  lost_note: string | null
  conversation_id: string | null
  last_inbound_at: string | null
  awaiting_reply_since: string | null
  booking: BookingFacts | null
  itinerary: ItineraryFacts | null
  quotes: QuoteFacts[]
  enquiry: EnquiryFacts | null
  brief: BriefFacts | null
  /** Absent before migration 529. */
  plan?: PlanFacts | null
}

/** It reached the customer. "Not for me" (rejected) was still a quote; a draft that expired was not. */
export function wasSent(q: Pick<QuoteFacts, 'status' | 'sent_at'>): boolean {
  return Boolean(q.sent_at) || ['sent', 'viewed', 'accepted', 'rejected'].includes(q.status)
}

const answer = (q: QuoteFacts) => (q.status === 'accepted' ? 2 : q.declined_at || q.status === 'rejected' ? 0 : 1)

/**
 * The quotes the customer was sent, newest first, with the versions of one
 * trip counted once: the one they accepted, else one they have not turned
 * down, else the main quote. Between equals, the main quote.
 */
export function sentQuotes(quotes: readonly QuoteFacts[]): QuoteFacts[] {
  const sent = quotes.filter(wasSent)
  const best = new Map<string, QuoteFacts>()
  for (const q of sent) {
    const group = q.variant_of ?? q.id
    const now = best.get(group)
    if (!now || answer(q) > answer(now) || (answer(q) === answer(now) && !q.variant_of)) best.set(group, q)
  }
  return sent.filter(q => best.get(q.variant_of ?? q.id) === q)
}

/** A trip plan (no price) reached the customer: "Plan sent" until a quote goes. */
export function planWasSent(p: PlanFacts | null | undefined): boolean {
  return !!p && (Boolean(p.sent_at) || ['sent', 'changes', 'agreed'].includes(p.status))
}

/** `today` is the company's date, YYYY-MM-DD. */
export function stageOf(c: CaseFacts, today: string): Stage {
  if (c.closed_as === 'lost' || c.closed_as === 'not_enquiry') return c.closed_as

  const b = c.booking
  if (b) {
    if (b.status === 'cancelled') return 'cancelled'
    if (b.status === 'completed' || b.end_date < today) return 'completed'
    if (b.status === 'in_progress' || b.start_date <= today) return 'travelling'
    return b.status === 'pending_deposit' ? 'waiting_deposit' : 'confirmed'
  }

  // An itinerary sent on its own (no quote record) carried its price too.
  if (c.manual_quoted_at || c.quotes.some(wasSent) || ['sent', 'confirmed'].includes(c.itinerary?.status ?? '')) return 'quoted'
  if (planWasSent(c.plan)) return 'plan_sent'
  if (c.first_reply_at) return 'in_conversation'
  // Staff added this person themselves (a call, a referral) and nobody has
  // written: they are already being talked to, not waiting for a first reply.
  if (c.source === 'direct' && !c.last_inbound_at) return 'in_conversation'
  return 'new'
}

/** Since when the customer has been waiting for us; null when they are not. */
export function waitingSince(c: CaseFacts, stage: Stage): string | null {
  if (stage === 'completed' || stage === 'lost' || stage === 'not_enquiry' || stage === 'cancelled') return null
  if (stage === 'new' && c.source !== 'direct') return c.opened_at
  return c.awaiting_reply_since
}

/** The booking's total, else the last price the customer was given. */
export function valueOf(c: CaseFacts): { amount: number; currency: string } | null {
  if (c.booking) return money(c.booking.total, c.booking.currency)
  const prices = sentQuotes(c.quotes).map(q => ({ at: q.sent_at ?? q.created_at, value: money(q.total, q.currency) }))
  if (c.manual_quoted_at) prices.push({ at: c.manual_quoted_at, value: money(c.manual_quote_amount, c.manual_quote_currency) })
  prices.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
  return prices.find(p => p.value)?.value ?? null
}

function money(amount: unknown, currency: string | null): { amount: number; currency: string } | null {
  const n = Number(amount)
  return Number.isFinite(n) && n > 0 && currency ? { amount: n, currency } : null
}
