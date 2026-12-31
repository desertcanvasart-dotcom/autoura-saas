// ============================================
// A sales case as its card
// ============================================

import { msg } from '@/lib/i18n/core'
import { latenessOf, type Lateness, type WorkingHours } from './working-hours'
import { sentQuotes, stageOf, valueOf, waitingSince, type CaseFacts, type Stage } from './stage'

export const SALES_SOURCES = ['website', 'whatsapp', 'email', 'concierge', 'direct'] as const
export const SOURCE_LABEL: Record<string, string> = {
  website: msg('Website'), whatsapp: msg('WhatsApp'), email: msg('Email'), concierge: msg('AI Concierge'), direct: msg('Added by staff'),
}

export interface SalesCard {
  id: string
  clientId: string
  name: string
  source: string
  stage: Stage
  openedAt: string
  trip: string | null
  /** As the customer or the trip says it: "2027-03-01 → 2027-03-08", "Spring". */
  dates: string | null
  /** YYYY-MM, when the dates say one. */
  month: string | null
  travellers: number | null
  value: { amount: number; currency: string } | null
  /** The value in the reporting currency; managers and admins only. */
  reportValue?: number | null
  assignedTo: string | null
  waitingSince: string | null
  late: Lateness
  quoteMark: 'accepted' | 'declined' | 'opened' | null
  declineReason: string | null
  /** The customer's answer to the trip plan, while no quote has gone (529). */
  planMark: 'agreed' | 'changes' | null
  planId: string | null
  /** The trip has started or ended and the deposit was never recorded. */
  depositMissing: boolean
  /** Nothing has happened for 21 days, since then (lib/sales/quiet.ts). Open cards on the board only. */
  quietSince?: string | null
  /** Email and numbers, for the search; on the board only. */
  contact?: string[]
  /** The WhatsApp number Block would block; on the board only. */
  blockable?: string | null
  closedAt: string | null
  lostReason: string | null
  lostNote: string | null
  conversationId: string | null
  enquiryId: string | null
  bookingId: string | null
}

const range = (from?: string | null, to?: string | null) => (from && to && from !== to ? `${from} → ${to}` : from || to || null)

/** "Nile Cruises" from https://site.com/en/nile-cruises/: the page they asked from. */
function pageName(url: string | null): string | null {
  if (!url) return null
  try {
    const last = decodeURIComponent(new URL(url).pathname).split('/').filter(Boolean).pop()
    return last && last.length > 3 ? last.replace(/[-_]+/g, ' ').replace(/^./, c => c.toUpperCase()) : null
  } catch { return null }
}

export interface CardContext { today: string; now: Date; hours: WorkingHours; timeZone: string }

export function toCard(c: CaseFacts, ctx: CardContext): SalesCard {
  const stage = stageOf(c, ctx.today)
  const waiting = waitingSince(c, stage)
  const { booking, itinerary, enquiry, brief } = c
  const asked = enquiry?.dates
  const sent = sentQuotes(c.quotes)
  const lastSent = sent[0] ?? null
  const destinations = Array.isArray(brief?.destinations) ? brief.destinations.filter((d): d is string => typeof d === 'string') : []

  const dates = booking ? range(booking.start_date, booking.end_date)
    : itinerary?.start_date ? range(itinerary.start_date, itinerary.end_date)
      : range(asked?.from, asked?.to) ?? asked?.month ?? brief?.dates ?? null
  const month = /^\d{4}-\d{2}/.exec(dates ?? '')?.[0] ?? null

  return {
    id: c.id,
    clientId: c.client_id,
    name: c.client_name || 'No name',
    source: c.source,
    stage,
    openedAt: c.opened_at,
    trip: booking?.trip_name || itinerary?.trip_name || c.plan?.name || enquiry?.tour || pageName(enquiry?.page ?? null) || destinations.join(', ') || null,
    dates,
    month,
    travellers: booking?.travellers ?? itinerary?.travellers ?? enquiry?.travellers
      ?? (((enquiry?.adults ?? 0) + (enquiry?.children ?? 0)) || null) ?? brief?.travellers ?? null,
    value: valueOf(c),
    assignedTo: c.assigned_to,
    waitingSince: waiting,
    late: latenessOf(waiting, ctx.now, ctx.hours, ctx.timeZone),
    // The newest quote speaks: a declined one that was changed and sent again is no longer declined.
    quoteMark: !lastSent || booking ? null
      : lastSent.status === 'accepted' ? 'accepted'
        : lastSent.declined_at || lastSent.status === 'rejected' ? 'declined'
          : lastSent.viewed_at ? 'opened' : null,
    declineReason: lastSent?.declined_at && !booking ? lastSent.decline_reason : null,
    planMark: stage === 'plan_sent' ? c.plan?.answer ?? null : null,
    planId: c.plan?.id ?? null,
    depositMissing: booking?.status === 'pending_deposit' && (stage === 'travelling' || stage === 'completed'),
    closedAt: c.closed_at,
    lostReason: c.lost_reason,
    lostNote: c.lost_note || (stage === 'cancelled' ? booking?.cancellation_reason ?? null : null),
    conversationId: c.conversation_id,
    enquiryId: enquiry?.id ?? null,
    bookingId: booking?.id ?? null,
  }
}

export interface CardFilters { source: string; assignee: string; month: string; search?: string }

const plain = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()

/** Every word is in the name, trip, email or number: capitals, accents and the way a number is typed do not matter. */
export function matchesSearch(c: SalesCard, search: string): boolean {
  const words = plain(search).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const digits = /^[\d\s+().-]+$/.test(search.trim()) ? search.replace(/\D/g, '').replace(/^0+/, '') : ''
  if (digits.length >= 4 && c.contact?.some(v => !v.includes('@') && v.replace(/\D/g, '').includes(digits))) return true
  const text = plain([c.name, c.trip ?? '', ...(c.contact ?? [])].join(' '))
  return words.every(w => text.includes(w))
}

/** 'all' lets everything through; assignee 'none' is nobody's. */
export function filterCards(cards: readonly SalesCard[], f: CardFilters): SalesCard[] {
  return cards.filter(c =>
    (f.source === 'all' || c.source === f.source)
    && (f.assignee === 'all' || (f.assignee === 'none' ? !c.assignedTo : c.assignedTo === f.assignee))
    && (f.month === 'all' || c.month === f.month)
    && matchesSearch(c, f.search ?? ''))
}

/** Waiting customers first, the longest wait on top; then the newest. */
export function orderCards(cards: readonly SalesCard[]): SalesCard[] {
  const t = (iso: string) => new Date(iso).getTime()
  return [...cards].sort((a, b) =>
    a.waitingSince && b.waitingSince ? t(a.waitingSince) - t(b.waitingSince)
      : a.waitingSince ? -1 : b.waitingSince ? 1
        : t(b.openedAt) - t(a.openedAt))
}

/** A column's total, and the cards whose currency could not be converted (named, never added). */
export function totalOf(cards: readonly SalesCard[]): { total: number; unconverted: SalesCard[] } {
  return {
    total: cards.reduce((s, c) => s + (c.reportValue ?? 0), 0),
    unconverted: cards.filter(c => c.value && c.reportValue == null),
  }
}
