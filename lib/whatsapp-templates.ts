// ============================================
// A company's approved WhatsApp templates (migration 557)
// ============================================
// WhatsApp lets a business type a free message only within 24 hours of the
// customer's last one. After that only an approved TEMPLATE goes through
// (Twilio's error 63016, Meta's 131047).
//
// Each company has its own (the white-label rule: nothing a company sends may
// be another company's), in whatsapp_templates: one per purpose and language.
// WhatsApp approves it once; each connection names it its own way, Twilio by
// its HX id and Meta by name and language. A row holds one or both, and a send
// uses the one for the connection the company's number is on (lib/whatsapp).
//
// Pure: the screens import it. Reading and saving is lib/whatsapp-template-store.

import { ENGLISH, msg, type Words } from '@/lib/i18n/core'
import { CUSTOMER_LANGUAGES, LANGUAGE_INFO, type CustomerLanguage } from '@/lib/customer-language/languages'

/** What can stand in a blank, and how the Settings screen says it. */
export const TEMPLATE_FIELDS = {
  first_name: msg('First name'),
  company: msg('Your company’s name'),
  trip_name: msg('Trip name'),
  dates: msg('Trip dates'),
  quote_number: msg('Quote number'),
  booking_number: msg('Booking number'),
  guests: msg('Number of guests'),
  link: msg('Link to the quote'),
} as const
export type TemplateField = keyof typeof TEMPLATE_FIELDS
export type TemplateValues = Partial<Record<TemplateField, string | null | undefined>>

interface Purpose { label: string; when: string; fields: readonly TemplateField[]; needs?: TemplateField; example: string }
export const TEMPLATE_PURPOSES = {
  follow_up: {
    label: msg('Follow-up'), when: msg('You press “Send follow-up” in a chat that has been quiet for more than 24 hours.'),
    fields: ['first_name', 'company'],
    example: 'Hello {{1}}, this is {{2}}. You wrote to us about a trip, and we would be glad to help you plan it. Reply here whenever suits you.',
  },
  quote_ready: {
    label: msg('Quote ready'), when: msg('You send a quote on WhatsApp to a client who has been quiet for more than 24 hours.'),
    // Without the link they would hear of a quote and never see it.
    fields: ['first_name', 'company', 'trip_name', 'quote_number', 'link'], needs: 'link',
    example: 'Hello {{1}}, your quote for {{2}} is ready. You can see it here: {{3}} Reply to this message with any question.',
  },
  booking_confirmed: {
    label: msg('Booking confirmed'), when: msg('You send a booking confirmation to a client who has been quiet for more than 24 hours.'),
    fields: ['first_name', 'company', 'trip_name', 'dates', 'booking_number'],
    example: 'Hello {{1}}, your booking {{2}} is confirmed: {{3}}, {{4}}. Reply here if you have any question.',
  },
  supplier_request: {
    label: msg('Supplier request'), when: msg('You notify a guide, a driver or a restaurant who has not written to you in 24 hours.'),
    fields: ['first_name', 'company', 'trip_name', 'dates', 'guests'],
    example: 'Hello {{1}}, {{2}} would like to book you: {{3}}, {{4}}, {{5}} guests. Please reply here to confirm and get the details.',
  },
} as const satisfies Record<string, Purpose>
export type TemplatePurpose = keyof typeof TEMPLATE_PURPOSES
export const PURPOSES = Object.keys(TEMPLATE_PURPOSES) as TemplatePurpose[]
export const purposeInfo = (p: TemplatePurpose): Purpose => TEMPLATE_PURPOSES[p]
export const isTemplatePurpose = (v: unknown): v is TemplatePurpose => typeof v === 'string' && Object.hasOwn(TEMPLATE_PURPOSES, v)

export const FOLLOW_UP_LANGUAGES = CUSTOMER_LANGUAGES
export type FollowUpLanguage = CustomerLanguage
export const FOLLOW_UP_LANGUAGE_NAMES = Object.fromEntries(CUSTOMER_LANGUAGES.map(l => [l, LANGUAGE_INFO[l].name])) as Record<FollowUpLanguage, string>

export interface StoredTemplate {
  purpose: TemplatePurpose
  language: FollowUpLanguage
  body: string
  /** fields[0] goes in {{1}}, fields[1] in {{2}} … */
  fields: TemplateField[]
  contentSid: string | null
  meta: { name: string; language: string } | null
  /** WhatsApp's verdict: approved, pending, rejected, paused, disabled … */
  status: string
  category: string | null
  rejectionReason: string | null
}

/** WhatsApp's customer-service window. */
export const WINDOW_HOURS = 24
/** The chat says so when less than this is left. */
export const WINDOW_WARNING_HOURS = 4

/** The follow-ups in the order to offer them: the customer's own language first (docs/plans/CUSTOMER-LANGUAGE.md, stage B). */
export function followUpOrder(customer: string | null | undefined): FollowUpLanguage[] {
  return isFollowUpLanguage(customer) ? [customer, ...FOLLOW_UP_LANGUAGES.filter(l => l !== customer)] : [...FOLLOW_UP_LANGUAGES]
}

export function isFollowUpLanguage(v: unknown): v is FollowUpLanguage {
  return typeof v === 'string' && (FOLLOW_UP_LANGUAGES as readonly string[]).includes(v)
}

/** A Twilio Content template ID: "HX" and 32 hex characters. */
export function isContentSid(v: unknown): v is string {
  return typeof v === 'string' && /^HX[0-9a-f]{32}$/i.test(v.trim())
}

/** A Meta template name: lower-case letters, digits and underscores. */
export function isMetaTemplateName(v: unknown): v is string {
  return typeof v === 'string' && /^[a-z0-9_]{1,512}$/.test(v.trim())
}

/** A row of whatsapp_templates; null when it is not one we know. */
export function readTemplate(row: unknown): StoredTemplate | null {
  const r = (row ?? {}) as Record<string, unknown>
  if (!isTemplatePurpose(r.purpose) || !isFollowUpLanguage(r.language) || typeof r.body !== 'string') return null
  const text = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  const name = text(r.meta_name)
  return {
    purpose: r.purpose, language: r.language, body: r.body,
    fields: (Array.isArray(r.fields) ? r.fields : []).filter((f): f is TemplateField => typeof f === 'string' && Object.hasOwn(TEMPLATE_FIELDS, f)),
    contentSid: text(r.content_sid),
    meta: name ? { name, language: text(r.meta_language) ?? r.language } : null,
    status: text(r.status) ?? 'pending', category: text(r.category), rejectionReason: text(r.rejection_reason),
  }
}

/** How many blanks a text has: its highest {{n}}. */
export function blanksIn(body: string): number {
  return Math.max(0, ...[...body.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map(m => Number(m[1])))
}

/** Why a saved template cannot be sent yet, in words for the Settings screen; null when it can. */
export function templateProblem(row: StoredTemplate, provider: 'twilio' | 'meta', t: Words['t'] = ENGLISH.t): string | null {
  if (provider === 'meta' ? !row.meta : !row.contentSid) {
    return provider === 'meta' ? t('Your number sends through Meta, and this has no Meta name yet.') : t('Your number sends through Twilio, and this has no Twilio ID yet.')
  }
  if (row.status !== 'approved') return row.status === 'pending' ? t('Waiting for WhatsApp to approve it.') : t('WhatsApp’s answer: {status}.', { status: row.status })
  if (row.fields.length < blanksIn(row.body)) return t('Choose what goes in each blank.')
  const { needs } = purposeInfo(row.purpose)
  if (needs && !row.fields.slice(0, blanksIn(row.body)).includes(needs)) return t('It must have a blank for: {field}.', { field: t(TEMPLATE_FIELDS[needs]).toLowerCase() })
  return null
}

/** Meta refuses a value with a line break or a tab, or with more than four spaces together. */
const oneLine = (v: string | null | undefined) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 500)

/** The value of each blank; null when one has none, because WhatsApp refuses an empty one. */
export function templateVariables(t: Pick<StoredTemplate, 'body' | 'fields'>, values: TemplateValues): Record<string, string> | null {
  const out: Record<string, string> = {}
  for (let n = 1; n <= blanksIn(t.body); n++) {
    const field = t.fields[n - 1]
    const value = field ? oneLine(values[field]) : ''
    if (!value) return null
    out[String(n)] = value
  }
  return out
}

/** The template text with its blanks filled, as kept in the conversation. */
export function fillTemplate(body: string, variables: Record<string, string>): string {
  return body.replace(/\{\{\s*(\d+)\s*\}\}/g, (all, n: string) => variables[n] ?? all)
}

/** The one to send: the customer's language, else English; only one that can go with these values. */
export function templateToSend(
  list: readonly StoredTemplate[], purpose: TemplatePurpose, language: string | null, provider: 'twilio' | 'meta', values: TemplateValues,
): { template: StoredTemplate; variables: Record<string, string>; text: string } | null {
  for (const l of new Set([language, 'en'])) {
    const template = list.find(t => t.purpose === purpose && t.language === l)
    if (!template || templateProblem(template, provider)) continue
    const variables = templateVariables(template, values)
    if (variables) return { template, variables, text: fillTemplate(template.body, variables) }
  }
  return null
}

export const firstNameOf = (name: string | null | undefined): string | null => (name ?? '').trim().split(/\s+/)[0] || null

/** "3 March 2027 to 10 March 2027", for a blank. */
export function tripDates(from: string | null | undefined, to: string | null | undefined): string | null {
  const day = (iso: string) => new Date(`${iso.slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  if (!from) return null
  return to && to.slice(0, 10) !== from.slice(0, 10) ? `${day(from)} – ${day(to)}` : day(from)
}

export interface WindowState {
  /** A free message can go now. */
  open: boolean
  /** When the customer last wrote; null = never on this conversation. */
  lastInboundAt: string | null
  /** When the window closes (open) or closed (shut); null when never opened. */
  closesAt: string | null
}

/** Whether WhatsApp still allows a free message, from the customer's last message. */
export function windowState(lastInboundAt: string | null | undefined, now: Date = new Date()): WindowState {
  if (!lastInboundAt) return { open: false, lastInboundAt: null, closesAt: null }
  const last = new Date(lastInboundAt)
  if (Number.isNaN(last.getTime())) return { open: false, lastInboundAt: null, closesAt: null }
  const closes = new Date(last.getTime() + WINDOW_HOURS * 3600_000)
  return { open: now < closes, lastInboundAt: last.toISOString(), closesAt: closes.toISOString() }
}

/** "2 h 10 min" left, when it is little enough to say so; null otherwise. */
export function windowClosingSoon(w: WindowState, now: Date = new Date()): string | null {
  if (!w.open || !w.closesAt) return null
  const minutes = Math.ceil((Date.parse(w.closesAt) - now.getTime()) / 60_000)
  if (minutes > WINDOW_WARNING_HOURS * 60) return null
  const h = Math.floor(minutes / 60)
  return [h ? `${h} h` : '', minutes % 60 || !h ? `${minutes % 60} min` : ''].filter(Boolean).join(' ')
}
