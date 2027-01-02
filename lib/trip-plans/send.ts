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

import { msg } from '@/lib/i18n/core'
import { escapeHtml } from '@/lib/html-escape'
import { planDate, planLanguage, planOptionName, planWords, type PlanLanguage } from '@/lib/customer-language/trip-plan-words'
import { cleanDays, dayDates, planCities, planOptions, suggestedName, type PlanDay, type PlanOption } from './core'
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
  /** The first option's days (the only ones when there is one option). */
  days: PlanDay[]
  /** Every option, when there are 2 or 3 (529); absent for one. */
  options?: PlanOption[]
  /** The language it was sent in; absent for English. */
  language?: PlanLanguage
}

/** The options of a snapshot: one (its days) or the 2–3 it was sent with. */
export function snapshotOptions(s: PlanSnapshot): PlanOption[] {
  return s.options && s.options.length > 1 ? s.options : [{ label: '', days: s.days }]
}

export function partyText(adults: number | null, childAges: unknown, language: PlanLanguage = 'en'): string | null {
  const w = planWords(language)
  const kids = Array.isArray(childAges) ? childAges.length : 0
  const a = adults ?? 0
  const bits: string[] = []
  if (a > 0) bits.push(w.adults(a))
  if (kids > 0) bits.push(w.children(kids))
  return bits.length ? bits.join(w.and) : null
}

/** The name of a plan staff did not name: "Cairo, Aswan and Luxor, 5 days". */
function nameFor(days: PlanDay[], language: PlanLanguage): string {
  if (language === 'en') return suggestedName(days)
  const w = planWords(language)
  const cities = planCities(days)
  const where = cities.length <= 1 ? (cities[0] ?? w.trip) : `${cities.slice(0, -1).join(w.comma)}${w.and}${cities[cities.length - 1]}`
  return days.length ? `${where}${w.comma}${w.days(days.length)}` : where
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
  option_label?: string | null
  options?: unknown
  client_name: string | null
}, hotelLevelLabel: string | null, language: PlanLanguage = 'en'): PlanSnapshot {
  const all = planOptions(plan).map(o => ({ label: o.label, days: o.days.map(d => ({ ...d, block_code: null })) }))
  const days = all[0].days
  return {
    name: plan.name.trim() || nameFor(days, language),
    startDate: plan.start_date,
    hotelLevel: hotelLevelLabel === planWords('en').noHotels ? planWords(language).noHotels : hotelLevelLabel,
    party: partyText(plan.adults, plan.child_ages, language),
    // Japanese greets by the whole name: 様 follows it.
    firstName: language === 'ja' ? plan.client_name?.trim() || null : firstNameOf(plan.client_name),
    days,
    ...(all.length > 1 ? { options: all } : {}),
    ...(language === 'en' ? {} : { language }),
  }
}

/** A stored snapshot read back, defensively (it is JSON from the database). */
export function readSnapshot(raw: unknown): PlanSnapshot | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null)
  const days = cleanDays(r.days)
  const options = Array.isArray(r.options) && r.options.length > 1
    ? r.options.slice(0, 3).map(o => {
      const x = (o && typeof o === 'object' ? o : {}) as Record<string, unknown>
      return { label: typeof x.label === 'string' ? x.label.slice(0, 80) : '', days: cleanDays(x.days) }
    })
    : null
  const language = planLanguage(r.language)
  return {
    name: str(r.name) ?? nameFor(days, language),
    startDate: str(r.startDate),
    hotelLevel: str(r.hotelLevel),
    party: str(r.party),
    firstName: str(r.firstName),
    days,
    ...(options ? { options } : {}),
    ...(language === 'en' ? {} : { language }),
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
  const w = planWords(s.language)
  const out: Array<{ label: string; value: string }> = []
  const all = snapshotOptions(s)
  const lengths = [...new Set(all.map(o => o.days.length).filter(Boolean))].sort((a, b) => a - b)
  if (all.length > 1) out.push({ label: w.fOptions, value: String(all.length) })
  if (lengths.length) {
    const last = lengths[lengths.length - 1]
    out.push({ label: w.fLength, value: lengths.length > 1 ? w.days(lengths.join(w.or)) : w.days(last) })
  }
  const n = lengths[lengths.length - 1] ?? 0
  if (s.startDate) {
    // With options of different lengths, the dates run from arrival only.
    const dates = dayDates(s.startDate, Math.max(1, n))
    const last = dates[dates.length - 1]
    out.push(lengths.length > 1
      ? { label: w.fArrival, value: planDate(s.startDate, w) }
      : { label: w.fDates, value: n > 1 && last ? w.dates(planDate(s.startDate, w), planDate(last, w)) : planDate(s.startDate, w) })
  }
  const cities = planCities(all.flatMap(o => o.days))
  if (cities.length) out.push({ label: w.fPlaces, value: cities.join(w.comma) })
  if (s.party) out.push({ label: w.fTravellers, value: s.party })
  if (s.hotelLevel) out.push({ label: w.fHotels, value: s.hotelLevel })
  return out
}

/** The WhatsApp message: a greeting, the link, and the next step. */
export function planWhatsAppText(o: { snapshot: PlanSnapshot; company: string; pageUrl: string | null; pdf: boolean }): string {
  const w = planWords(o.snapshot.language)
  const all = snapshotOptions(o.snapshot)
  const lines = [w.hello(o.snapshot.firstName), '', all.length > 1
    ? w.hereOptions(all.length, `*${o.snapshot.name}*`)
    : w.herePlan(`*${o.snapshot.name}*`)]
  const facts = snapshotFacts(o.snapshot).filter(f => f.label !== w.fTravellers && f.label !== w.fOptions)
  if (facts.length) lines.push(facts.map(f => `${f.label}: ${f.value}`).join('\n'))
  if (all.length > 1) lines.push('', all.map((x, i) => `${planOptionName(x, i, w)} (${w.days(x.days.length)})`).join('\n'))
  if (o.pageUrl) lines.push('', all.length > 1
    ? `${w.seeOptions}\n${o.pageUrl}`
    : `${w.seePlan}\n${o.pageUrl}`)
  if (o.pdf) lines.push('', o.pageUrl ? w.waPdfToo : w.waPdfOnly)
  lines.push('', w.nextStep)
  if (o.company) lines.push('', o.company)
  return lines.join('\n')
}

export function planEmailSubject(s: PlanSnapshot, company: string): string {
  return planWords(s.language).subject(s.name, company)
}

/** The email body (HTML, every value escaped). */
export function planEmailHtml(o: { snapshot: PlanSnapshot; company: string; pageUrl: string | null; pdf: boolean; note?: string | null }): string {
  const e = escapeHtml
  const w = planWords(o.snapshot.language)
  const all = snapshotOptions(o.snapshot)
  const name = `<strong>${e(o.snapshot.name)}</strong>`
  const facts = snapshotFacts(o.snapshot)
  const parts = [
    `<p>${e(w.dear(o.snapshot.firstName))}</p>`,
    all.length > 1
      ? `<p>${w.hereOptions(all.length, name)}</p><p>${all.map((x, i) => e(`${planOptionName(x, i, w)} (${w.days(x.days.length)})`)).join('<br/>')}</p>`
      : `<p>${w.herePlan(name)}</p>`,
    o.note ? `<p>${e(o.note).replace(/\n/g, '<br/>')}</p>` : '',
    facts.length ? `<table cellpadding="4" style="border-collapse:collapse;font-size:14px">${facts.map(f => `<tr><td style="color:#6b7280">${e(f.label)}</td><td>${e(f.value)}</td></tr>`).join('')}</table>` : '',
    o.pageUrl
      ? `<p><a href="${e(o.pageUrl)}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;border-radius:8px;text-decoration:none">${w.emailButton}</a></p><p style="font-size:13px;color:#6b7280">${w.emailPage}</p>`
      : '',
    o.pdf ? `<p>${o.pageUrl ? w.emailPdfToo : w.emailPdfOnly}</p>` : '',
    `<p>${e(w.nextStep)}</p>`,
    o.company ? `<p>${w.regards}<br/>${e(o.company)}</p>` : '',
  ]
  return parts.filter(Boolean).join('\n')
}

export type SendChannelOrLink = 'whatsapp' | 'email' | 'link'

export interface SendRequest {
  channel: SendChannelOrLink
  parts: SendParts
  to: string | null
  note: string | null
  /** Absent = English. */
  language?: PlanLanguage
  /** The plan is already written in that language: nothing to translate. */
  asWritten?: boolean
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** The send request from a body, or the reason it cannot be sent. */
export function readSendRequest(body: unknown): { req: SendRequest | null; error: string | null } {
  const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>
  const channel = b.channel
  if (channel !== 'whatsapp' && channel !== 'email' && channel !== 'link') return { req: null, error: msg('Send by WhatsApp, by email, or copy the link.') }
  const parts = channel === 'link' ? 'page' : b.parts
  if (parts !== 'page' && parts !== 'pdf' && parts !== 'both') return { req: null, error: msg('Choose the page, the PDF or both.') }
  const to = typeof b.to === 'string' ? b.to.trim() : ''
  if (channel === 'email' && !EMAIL.test(to)) return { req: null, error: msg('That email address is not complete.') }
  if (channel === 'whatsapp' && to.replace(/\D/g, '').length < 7) return { req: null, error: msg('That WhatsApp number is not complete.') }
  const note = typeof b.note === 'string' && b.note.trim() ? b.note.trim().slice(0, 2000) : null
  return { req: { channel, parts, to: channel === 'link' ? null : to, note, ...(planLanguage(b.language) === 'en' ? {} : { language: planLanguage(b.language), asWritten: b.asWritten === true }) }, error: null }
}

/** Where the plan stands after the customer's answer, or after a sending. */
export function statusAfterSend(current: string): string {
  return current === 'priced' || current === 'archived' ? current : 'sent'
}
export function statusAfterAnswer(current: string, answer: 'agreed' | 'changes'): string {
  if (current === 'priced') return current
  return answer
}
