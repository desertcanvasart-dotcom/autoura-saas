// ============================================
// Sending a trip plan (pure)
// ============================================
// docs/plans/TRIP-PLAN-FIRST.md, stage B. A sending keeps a snapshot of the
// plan as sent: the customer's page and PDF show that copy, so a later change
// to the plan never changes what they were sent. The page lives at
// /p/<token>; one live link per plan.
//
// No price anywhere: the snapshot carries no supplier, cost or total — the
// plan has none, and this file is the allowlist of what crosses.

import { escapeHtml } from '@/lib/html-escape'
import { cleanDays, dayDates, planCities, shortDate, suggestedName, type PlanDay } from './core'
import type { SendParts } from '@/lib/quotes/send-parts'

/** How long a plan link opens (a plan has no validity date). */
export const PLAN_LINK_DAYS = 90
const DAY_MS = 24 * 60 * 60 * 1000

export function planLinkExpiresAt(now: Date): Date {
  return new Date(now.getTime() + PLAN_LINK_DAYS * DAY_MS)
}

export interface PlanSnapshot {
  name: string
  startDate: string | null
  /** "4-star", "No hotels", or null when not chosen. */
  hotelLevel: string | null
  /** "2 adults and 1 child", or null. */
  party: string | null
  /** The customer's first name, for the greeting. */
  firstName: string | null
  days: PlanDay[]
}

export function partyText(adults: number | null, childAges: unknown): string | null {
  const kids = Array.isArray(childAges) ? childAges.length : 0
  const a = adults ?? 0
  const bits: string[] = []
  if (a > 0) bits.push(`${a} adult${a === 1 ? '' : 's'}`)
  if (kids > 0) bits.push(`${kids} child${kids === 1 ? '' : 'ren'}`)
  return bits.length ? bits.join(' and ') : null
}

export const firstNameOf = (full: string | null | undefined): string | null => {
  const f = String(full ?? '').trim().split(/\s+/)[0]
  return f ? f : null
}

/** The plan as the customer will see it. Only these fields cross. */
export function makeSnapshot(plan: {
  name: string
  start_date: string | null
  adults: number | null
  child_ages: unknown
  days: unknown
  client_name: string | null
}, hotelLevelLabel: string | null): PlanSnapshot {
  const days = cleanDays(plan.days).map(d => ({ ...d, block_code: null }))
  return {
    name: plan.name.trim() || suggestedName(days),
    startDate: plan.start_date,
    hotelLevel: hotelLevelLabel,
    party: partyText(plan.adults, plan.child_ages),
    firstName: firstNameOf(plan.client_name),
    days,
  }
}

/** A stored snapshot read back, defensively (it is JSON from the database). */
export function readSnapshot(raw: unknown): PlanSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null)
  const days = cleanDays(r.days)
  return {
    name: str(r.name) ?? suggestedName(days),
    startDate: str(r.startDate),
    hotelLevel: str(r.hotelLevel),
    party: str(r.party),
    firstName: str(r.firstName),
    days,
  }
}

/** The hotel level's words for the customer. */
export function hotelLevelWords(level: string | null, label: string | null): string | null {
  if (!level) return null
  if (level === 'none') return 'No hotels'
  return label || level
}

export function planPageUrl(base: string, token: string): string {
  return `${base.replace(/\/+$/, '')}/p/${token}`
}

/** Facts for the top of the page and the messages. */
export function snapshotFacts(s: PlanSnapshot): Array<{ label: string; value: string }> {
  const out: Array<{ label: string; value: string }> = []
  const n = s.days.length
  if (n) out.push({ label: 'Length', value: `${n} day${n === 1 ? '' : 's'}` })
  if (s.startDate) {
    const dates = dayDates(s.startDate, Math.max(1, n))
    const last = dates[dates.length - 1]
    out.push({ label: 'Dates', value: n > 1 && last ? `${shortDate(s.startDate)} to ${shortDate(last)}` : shortDate(s.startDate) })
  }
  const cities = planCities(s.days)
  if (cities.length) out.push({ label: 'Places', value: cities.join(', ') })
  if (s.party) out.push({ label: 'Travellers', value: s.party })
  if (s.hotelLevel) out.push({ label: 'Hotels', value: s.hotelLevel })
  return out
}

const NEXT_STEP = "There is no price yet: we'll send it as soon as the plan suits you."

/** The WhatsApp message: a greeting, the link, and the next step. */
export function planWhatsAppText(o: { snapshot: PlanSnapshot; company: string; pageUrl: string | null; pdf: boolean }): string {
  const hi = o.snapshot.firstName ? `Hello ${o.snapshot.firstName},` : 'Hello,'
  const lines = [hi, '', `Here is the plan for your trip: *${o.snapshot.name}*.`]
  const facts = snapshotFacts(o.snapshot).filter(f => f.label !== 'Travellers')
  if (facts.length) lines.push(facts.map(f => `${f.label}: ${f.value}`).join('\n'))
  if (o.pageUrl) lines.push('', `See it day by day, and tell us if it works for you or what to change:\n${o.pageUrl}`)
  if (o.pdf) lines.push('', o.pageUrl ? 'The PDF is attached too.' : 'The plan is in the PDF.')
  lines.push('', NEXT_STEP)
  if (o.company) lines.push('', o.company)
  return lines.join('\n')
}

export function planEmailSubject(s: PlanSnapshot, company: string): string {
  return `Your trip plan: ${s.name}${company ? ` — ${company}` : ''}`
}

/** The email body (HTML, every value escaped). */
export function planEmailHtml(o: { snapshot: PlanSnapshot; company: string; pageUrl: string | null; pdf: boolean; note?: string | null }): string {
  const e = escapeHtml
  const hi = o.snapshot.firstName ? `Dear ${e(o.snapshot.firstName)},` : 'Hello,'
  const facts = snapshotFacts(o.snapshot)
  const parts = [
    `<p>${hi}</p>`,
    `<p>Here is the plan for your trip: <strong>${e(o.snapshot.name)}</strong>.</p>`,
    o.note ? `<p>${e(o.note).replace(/\n/g, '<br/>')}</p>` : '',
    facts.length ? `<table cellpadding="4" style="border-collapse:collapse;font-size:14px">${facts.map(f => `<tr><td style="color:#6b7280">${e(f.label)}</td><td>${e(f.value)}</td></tr>`).join('')}</table>` : '',
    o.pageUrl
      ? `<p><a href="${e(o.pageUrl)}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;border-radius:8px;text-decoration:none">See your plan day by day</a></p><p style="font-size:13px;color:#6b7280">On the page you can tell us it works for you, or what you'd like to change.</p>`
      : '',
    o.pdf ? `<p>${o.pageUrl ? 'The plan is also attached as a PDF.' : 'The plan is attached as a PDF.'}</p>` : '',
    `<p>${e(NEXT_STEP)}</p>`,
    o.company ? `<p>Kind regards,<br/>${e(o.company)}</p>` : '',
  ]
  return parts.filter(Boolean).join('\n')
}

export type SendChannelOrLink = 'whatsapp' | 'email' | 'link'

export interface SendRequest {
  channel: SendChannelOrLink
  parts: SendParts
  to: string | null
  note: string | null
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The send request from a body, or the reason it cannot be sent. */
export function readSendRequest(body: unknown): { req: SendRequest | null; error: string | null } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const channel = b.channel
  if (channel !== 'whatsapp' && channel !== 'email' && channel !== 'link') return { req: null, error: 'Send by WhatsApp, by email, or copy the link.' }
  const parts = channel === 'link' ? 'page' : b.parts
  if (parts !== 'page' && parts !== 'pdf' && parts !== 'both') return { req: null, error: 'Choose the page, the PDF or both.' }
  const to = typeof b.to === 'string' ? b.to.trim() : ''
  if (channel === 'email' && !EMAIL.test(to)) return { req: null, error: 'That email address is not complete.' }
  if (channel === 'whatsapp' && to.replace(/\D/g, '').length < 7) return { req: null, error: 'That WhatsApp number is not complete.' }
  const note = typeof b.note === 'string' && b.note.trim() ? b.note.trim().slice(0, 2000) : null
  return { req: { channel, parts, to: channel === 'link' ? null : to, note }, error: null }
}

/** Where the plan stands after the customer's answer, or after a sending. */
export function statusAfterSend(current: string): string {
  return current === 'priced' || current === 'archived' ? current : 'sent'
}
export function statusAfterAnswer(current: string, answer: 'agreed' | 'changes'): string {
  if (current === 'priced') return current
  return answer
}
