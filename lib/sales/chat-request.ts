// ============================================
// Which trip request a chat is about
// ============================================
// conversation_requests (migration 556): a message belongs to the latest row
// that starts at or before it, and one from before the first row to the first.

import { msg } from '@/lib/i18n/core'
import { STAGE_LABEL } from './stage'
import { isOpenQuote, readVariantChoices, variantLabels } from '@/lib/quotes/variant-choices'
import type { SalesCard } from './board'
import type { QuoteFacts } from './stage'

export interface RequestRow { conversation_id: string; case_id: string; from_at: string }

export interface Stretch { conversationId: string; from: string | null; to: string | null }

/** The parts of the conversations that are about this request; null ends are open. */
export function stretchesOf(rows: readonly RequestRow[], caseId: string): Stretch[] {
  const talks = new Map<string, RequestRow[]>()
  for (const r of rows) talks.set(r.conversation_id, [...(talks.get(r.conversation_id) ?? []), r])
  return [...talks].flatMap(([conversationId, list]) => {
    const sorted = [...list].sort((a, b) => new Date(a.from_at).getTime() - new Date(b.from_at).getTime())
    return sorted.flatMap((r, i) => r.case_id === caseId
      ? [{ conversationId, from: i === 0 ? null : r.from_at, to: sorted[i + 1]?.from_at ?? null }] : [])
  })
}

/** What the inbox shows of a request. */
export interface ChatRequest {
  id: string
  title: string
  stage: string
  dates: string | null
  openedAt: string
  quote: { id: string; number: string | null } | null
  /** The quotes the customer can say yes to, newest first; none once booked or closed. */
  toBook: QuoteToBook[]
  bookingId: string | null
  assignedTo: string | null
}

export interface QuoteToBook {
  id: string
  number: string | null
  total: number
  currency: string
  travellers: number | null
  /** The customer already pressed Accept, or staff marked it. */
  accepted: boolean
  /** What this version of the trip is, when there are several. */
  version: string | null
}

export function quotesToBook(quotes: readonly QuoteFacts[]): QuoteToBook[] {
  const priced = quotes.filter(q => (isOpenQuote(q.status) || q.status === 'accepted') && Number(q.total) > 0)
  // One was accepted: that is the answer, and the database closed its versions.
  const accepted = priced.filter(q => q.status === 'accepted')
  const list = accepted.length ? accepted : priced
  const choices = list.map(q => readVariantChoices(q.variant_choices))
  const labels = choices.some(Boolean) ? variantLabels(choices) : []
  return list.map((q, i) => ({
    id: q.id, number: q.number, total: Number(q.total), currency: q.currency || 'EUR', travellers: q.travellers,
    accepted: q.status === 'accepted', version: labels[i] || null,
  }))
}

export function chatRequest(card: SalesCard, quotes: readonly QuoteFacts[], assignee: string | null): ChatRequest {
  const over = Boolean(card.bookingId) || card.stage === 'lost' || card.stage === 'not_enquiry'
  return {
    id: card.id, title: card.trip || msg('Trip request'), stage: STAGE_LABEL[card.stage], dates: card.dates, openedAt: card.openedAt,
    quote: quotes[0] ? { id: quotes[0].id, number: quotes[0].number } : null, toBook: over ? [] : quotesToBook(quotes),
    bookingId: card.bookingId, assignedTo: assignee,
  }
}
