// ============================================
// Which trip request a chat is about
// ============================================
// conversation_requests (migration 556): a message belongs to the latest row
// that starts at or before it, and one from before the first row to the first.

import { STAGE_LABEL } from './stage'
import type { SalesCard } from './board'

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
  bookingId: string | null
  assignedTo: string | null
}

export function chatRequest(card: SalesCard, quote: { id: string; number: string | null } | null, assignee: string | null): ChatRequest {
  return {
    id: card.id, title: card.trip || 'Trip request', stage: STAGE_LABEL[card.stage], dates: card.dates, openedAt: card.openedAt,
    quote, bookingId: card.bookingId, assignedTo: assignee,
  }
}
