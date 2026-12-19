// ============================================
// NEEDS ATTENTION — the dashboard's exceptions list (C4)
// ============================================
// A dashboard that shows totals tells an operator how the month is going. It
// does not tell them what will go wrong on Tuesday. This lists what must be
// fixed, each with a deep link to the screen that fixes it:
//
//   * every due or late check of every upcoming trip (lib/trip-check/rules,
//     the same rules as the booking's Trip check card)
//   * a portal change request or extra still pending: a customer is waiting
//
// The logic is PURE and lives here rather than in the route, so every rule is
// testable without a database: these are judgements about someone's trip, and
// "surfaced too late" is indistinguishable from "not surfaced at all".

import { waitingSince } from '@/lib/email/automated-senders'
import { isProblem, tripChecks, type TripBooking, type TripCheck, type TripCheckType, type TripFacts } from '@/lib/trip-check/rules'

export type AttentionType = TripCheckType | 'change_request' | 'extra_request' | 'chat_extra' | 'awaiting_reply' | 'review_request' | 'trip_cash' | 'trip_cash_waiting' | 'supplier_payment'
export type Severity = 'urgent' | 'soon'

export interface AttentionItem {
  type: AttentionType
  severity: Severity
  bookingId: string
  bookingNumber: string | null
  tripName: string | null
  clientName: string | null
  startDate: string | null
  detail: Record<string, unknown>
  href: string
}

export interface AttentionBooking extends TripBooking {
  booking_number?: string | null
  trip_name?: string | null
  client_id?: string | null
}

export interface AttentionChangeRequest {
  booking_id: string
  kind?: string | null
  requested_count?: number | null
  created_at?: string | null
}

/** An option a traveller asked for or accepted from the portal (migration
 *  321). Both wait on the office: 'requested' needs a price, 'accepted' needs
 *  the thing secured before it can be confirmed and billed. */
export interface AttentionExtraRequest {
  booking_id: string
  title?: string | null
  status?: string | null
  created_at?: string | null
}

export interface AttentionInput {
  /** Every booking whose trip has not ended. */
  bookings: AttentionBooking[]
  /** booking id → what its checks read. */
  facts: Map<string, TripFacts>
  changeRequests: AttentionChangeRequest[]
  /** Portal extras waiting on the office. Optional: absent before migration 321. */
  extraRequests?: AttentionExtraRequest[]
  /** client id → display name. */
  clientNames?: Map<string, string>
  /** Injected for testability; defaults to today. */
  today?: string
}

/** A trip check as a row of this list, so a check marked "not needed" on the
 *  booking is hidden here too, and the other way round. */
export function tripCheckItem(check: TripCheck, b: AttentionBooking, clientName: string | null = null): AttentionItem {
  return {
    type: check.type,
    severity: check.state === 'late' ? 'urgent' : 'soon',
    bookingId: b.id,
    bookingNumber: b.booking_number ?? null,
    tripName: b.trip_name ?? null,
    clientName,
    startDate: b.start_date ?? null,
    detail: check.detail,
    href: check.href,
  }
}

const NO_FACTS: TripFacts = { travellers: null, flights: null, lines: null, resources: null, itinerary: null, clashes: null }

export function buildAttentionItems(input: AttentionInput): {
  items: AttentionItem[]
  scannedBookings: number
} {
  const today = input.today ?? new Date().toISOString().slice(0, 10)
  const crByBooking = new Map<string, AttentionChangeRequest[]>()
  for (const cr of input.changeRequests) {
    const list = crByBooking.get(cr.booking_id) ?? []
    list.push(cr)
    crByBooking.set(cr.booking_id, list)
  }

  const items: AttentionItem[] = []
  const extraByBooking = new Map<string, AttentionExtraRequest[]>()
  for (const ex of input.extraRequests ?? []) {
    const list = extraByBooking.get(ex.booking_id) ?? []
    list.push(ex)
    extraByBooking.set(ex.booking_id, list)
  }

  for (const b of input.bookings) {
    if (b.status === 'cancelled') continue
    const base = {
      bookingId: b.id,
      bookingNumber: b.booking_number ?? null,
      tripName: b.trip_name ?? null,
      clientName: (b.client_id && input.clientNames?.get(b.client_id)) ?? null,
      startDate: b.start_date ?? null,
    }

    for (const check of tripChecks(b, input.facts.get(b.id) ?? NO_FACTS, today)) {
      if (isProblem(check)) items.push(tripCheckItem(check, b, base.clientName))
    }

    // Portal extras waiting on the office — always urgent: a customer
    //     has asked (or accepted) and is waiting.
    for (const ex of extraByBooking.get(b.id) ?? []) {
      items.push({
        ...base,
        type: 'extra_request',
        severity: 'urgent',
        detail: { title: ex.title ?? null, status: ex.status ?? null, requestedAt: ex.created_at ?? null },
        href: `/bookings/${b.id}`,
      })
    }

    // Pending change requests — always urgent: a customer is waiting on
    //    an answer they asked for themselves.
    for (const cr of crByBooking.get(b.id) ?? []) {
      items.push({
        ...base,
        type: 'change_request',
        severity: 'urgent',
        detail: { kind: cr.kind ?? null, requestedCount: cr.requested_count ?? null, requestedAt: cr.created_at ?? null },
        href: `/bookings/${b.id}`,
      })
    }
  }

  // Urgent first, then soonest departure. A stable secondary sort matters:
  // the list is read top-down and re-ordering it between refreshes would
  // make the same list look like new news.
  items.sort((a, z) => {
    if (a.severity !== z.severity) return a.severity === 'urgent' ? -1 : 1
    const ad = a.startDate ?? '9999-12-31'
    const zd = z.startDate ?? '9999-12-31'
    return ad < zd ? -1 : ad > zd ? 1 : 0
  })

  return { items, scannedBookings: input.bookings.length }
}

// ============================================
// A customer waiting on us for a day
// ============================================
// Separate from the booking signals above: a person who wrote in is waiting
// whether or not they have a booking, so this is built from conversations and
// merged in by the route. The dashboard's existing "Needs a reply" reads
// UNREAD flags, so a message someone opened and did not answer disappears
// from it — which is the one most worth chasing.

export interface AwaitingConversation {
  id: string
  contact_name?: string | null
  contact_email?: string | null
  awaiting_reply_since?: string | null
  /** The customer's newest message (migration 366). Part of the dismissal
   *  fingerprint: writing again brings a dismissed conversation back. */
  last_inbound_at?: string | null
}

/** Hours without an answer before a customer reaches the dashboard. */
export const AWAITING_REPLY_HOURS = 24

export function buildAwaitingReplyItems(
  conversations: readonly AwaitingConversation[],
  now: Date = new Date()
): AttentionItem[] {
  const items: AttentionItem[] = []
  for (const c of conversations) {
    // A no-reply address is not waiting for us. Live check 2026-09-18: the
    // five oldest "waiting" conversations were all robots.
    const waiting = waitingSince(c.contact_email, c.awaiting_reply_since)
    if (!waiting) continue
    const since = new Date(waiting)
    if (Number.isNaN(since.getTime())) continue
    const hours = (now.getTime() - since.getTime()) / 3_600_000
    if (hours < AWAITING_REPLY_HOURS) continue
    items.push({
      type: 'awaiting_reply',
      // Two days without an answer is a different problem from one.
      severity: hours >= AWAITING_REPLY_HOURS * 2 ? 'urgent' : 'soon',
      bookingId: c.id,
      bookingNumber: null,
      tripName: null,
      clientName: c.contact_name || c.contact_email || 'A customer',
      startDate: null,
      detail: { waitingSince: waiting, lastInboundAt: c.last_inbound_at ?? null, hours: Math.floor(hours) },
      href: `/inbox?channel=all&id=${c.id}`,
    })
  }
  return items.sort((a, z) => Number(z.detail.hours ?? 0) - Number(a.detail.hours ?? 0))
}

// ============================================
// An extra in a chat that is not on the booking
// ============================================
// However far away the trip is: the customer believes it is arranged.

export interface AttentionChatExtra {
  id: string
  booking_id: string
  title: string
  agreed: boolean
}

export function buildChatExtraItems(
  suggestions: readonly AttentionChatExtra[],
  bookings: readonly AttentionBooking[],
  clientNames: Map<string, string> = new Map()
): AttentionItem[] {
  const byId = new Map(bookings.map(b => [b.id, b]))
  return suggestions.flatMap((s): AttentionItem[] => {
    const b = byId.get(s.booking_id)
    if (!b || b.status === 'cancelled') return []
    return [{
      type: 'chat_extra',
      severity: s.agreed ? 'urgent' : 'soon',
      bookingId: b.id,
      bookingNumber: b.booking_number ?? null,
      tripName: b.trip_name ?? null,
      clientName: (b.client_id && clientNames.get(b.client_id)) ?? null,
      startDate: b.start_date ?? null,
      detail: { suggestionId: s.id, title: s.title, agreed: s.agreed },
      href: `/bookings/${b.id}#extras`,
    }]
  })
}

// ============================================
// A trip that ended: ask for a review
// ============================================

export interface EndedBooking {
  id: string
  booking_number: string | null
  trip_name: string | null
  end_date: string
  clients?: { full_name?: string | null } | null
  itineraries?: { client_name?: string | null } | null
}

export function buildReviewItems(bookings: readonly EndedBooking[]): AttentionItem[] {
  return bookings.map(b => ({
    type: 'review_request',
    severity: 'soon',
    bookingId: b.id,
    bookingNumber: b.booking_number,
    tripName: b.trip_name,
    clientName: b.clients?.full_name || b.itineraries?.client_name || null,
    startDate: null,
    detail: { endDate: b.end_date },
    href: `/bookings/${b.id}?review=1`,
  }))
}

// ============================================
// Trip cash to settle (migration 540)
// ============================================
// A trip that ended with cash still out: someone has to bring the leftover
// back, keep it for the next trip, or be paid what they spent over. Urgent
// once a week has passed or someone is owed money.

export interface CashToSettle {
  bookingId: string
  bookingNumber: string | null
  tripName: string | null
  endDate: string
  /** Per person and currency: given − spent (negative: they are owed). */
  open: Array<{ name: string; currency: string; left: number }>
}

export function buildTripCashItems(rows: readonly CashToSettle[], today: string): AttentionItem[] {
  return rows.filter(r => r.open.length).map(r => {
    const owed = r.open.some(o => o.left < 0)
    const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${r.endDate}T00:00:00Z`)) / 864e5)
    const first = r.open[0]
    return {
      type: 'trip_cash' as const,
      severity: owed || days > 7 ? 'urgent' as const : 'soon' as const,
      bookingId: r.bookingId,
      bookingNumber: r.bookingNumber,
      tripName: r.tripName,
      clientName: null,
      startDate: null,
      detail: { count: r.open.length, name: first.name, currency: first.currency, left: first.left, owed, endDate: r.endDate },
      href: `/bookings/${r.bookingId}?tab=cash`,
    }
  })
}

/** Payments a cash holder sent from their link that nobody accepted yet (546). */
export interface CashWaiting { bookingId: string; bookingNumber: string | null; tripName: string | null; lines: number; name: string; since: string }

export function buildCashWaitingItems(rows: readonly CashWaiting[], today: string): AttentionItem[] {
  return rows.filter(r => r.lines > 0).map(r => ({
    type: 'trip_cash_waiting' as const,
    // A day is enough: the holder sees "waiting" on their phone.
    severity: Date.parse(`${today}T00:00:00Z`) - Date.parse(r.since) > 2 * 864e5 ? 'urgent' as const : 'soon' as const,
    bookingId: r.bookingId,
    bookingNumber: r.bookingNumber,
    tripName: r.tripName,
    clientName: null,
    startDate: null,
    detail: { count: r.lines, name: r.name },
    href: `/bookings/${r.bookingId}?tab=cash`,
  }))
}

// ============================================
// Supplier payments due (Supplier bills › To pay, migration 541)
// ============================================
// One row per booking whose supplier lines are overdue or due within the
// next 3 days. Overdue is urgent.

export interface DuePayLine {
  bookingId: string
  bookingNumber: string | null
  tripName: string | null
  supplierName: string
  currency: string
  next: { on: string; amount: number } | null
  state: string
}

export function buildSupplierPayItems(lines: readonly DuePayLine[], today: string): AttentionItem[] {
  const soon = new Date(Date.parse(`${today}T00:00:00Z`) + 3 * 864e5).toISOString().slice(0, 10)
  const byBooking = new Map<string, DuePayLine[]>()
  for (const l of lines) {
    if (!l.next || l.next.on > soon || l.state === 'paid' || l.state === 'no_price') continue
    byBooking.set(l.bookingId, [...(byBooking.get(l.bookingId) ?? []), l])
  }
  return [...byBooking.values()].map(ls => {
    const sorted = [...ls].sort((a, z) => a.next!.on.localeCompare(z.next!.on))
    const first = sorted[0]
    const overdue = sorted.filter(l => l.next!.on < today).length
    return {
      type: 'supplier_payment' as const,
      severity: overdue ? 'urgent' as const : 'soon' as const,
      bookingId: first.bookingId,
      bookingNumber: first.bookingNumber,
      tripName: first.tripName,
      clientName: null,
      startDate: null,
      detail: { count: sorted.length, overdue, name: first.supplierName, currency: first.currency, amount: first.next!.amount, due: first.next!.on },
      href: `/bookings/${first.bookingId}?tab=suppliers`,
    }
  })
}

// ============================================
// Dismissed — "seen it, handled elsewhere"
// ============================================
// An operator can dismiss a row (migration 397). A dismissal is remembered
// with a fingerprint of the state it was made in, and only holds while that
// state does: when the situation changes the row comes back, because that is
// new news. Pure, so the "comes back" rules are testable without a database.

export interface AttentionDismissal {
  item_key: string
  fingerprint: string
}

/** Detail fields that move by themselves with the clock. A dismissal must not
 *  expire just because another hour passed. */
const CLOCK_FIELDS = new Set(['hours'])

/** Which item this is, stable across reloads: its kind and the record it is
 *  about. A booking can carry several requests, so those add when they were
 *  made (and an extra its title) to tell them apart. */
export function attentionKey(item: AttentionItem): string {
  const d = item.detail ?? {}
  const parts: string[] = [item.type, item.bookingId]
  if (item.type === 'change_request' || item.type === 'extra_request') {
    parts.push(String(d.requestedAt ?? ''))
  }
  if (item.type === 'extra_request') parts.push(String(d.title ?? ''))
  if (item.type === 'chat_extra') parts.push(String(d.suggestionId ?? ''))
  if (item.type === 'no_guide') parts.push(item.href)
  return parts.join(':').slice(0, 500)
}

/** The state the item was in, minus what the clock changes on its own. Keys
 *  are sorted so the same state always reads the same, wherever computed. */
export function attentionFingerprint(item: AttentionItem): string {
  const d = item.detail ?? {}
  const kept = Object.keys(d)
    .filter(k => !CLOCK_FIELDS.has(k))
    .sort()
    .map(k => [k, d[k] ?? null])
  return JSON.stringify(kept).slice(0, 2000)
}

/** Drops the items dismissed in their current state. A dismissal made in a
 *  state that no longer holds is ignored, so the item shows again. */
export function withoutDismissed(
  items: AttentionItem[],
  dismissals: readonly AttentionDismissal[]
): { items: AttentionItem[]; dismissed: number } {
  if (dismissals.length === 0) return { items, dismissed: 0 }
  const held = new Map(dismissals.map(r => [r.item_key, r.fingerprint]))
  const kept = items.filter(i => held.get(attentionKey(i)) !== attentionFingerprint(i))
  return { items: kept, dismissed: items.length - kept.length }
}
