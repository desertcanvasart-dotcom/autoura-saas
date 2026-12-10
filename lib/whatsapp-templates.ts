// ============================================
// WhatsApp follow-up templates (operator, 2026-11-19)
// ============================================
// WhatsApp lets a business type a free message only within 24 hours of the
// customer's last message. After that, Twilio refuses it with error 63016 and
// only an approved TEMPLATE goes through. Travel2Egypt's 13 failed sends in
// 30 days were all 63016, and the app had no template to send.
//
// Each company keeps its own approved follow-up templates, one per language,
// in tenants.settings.whatsapp_templates.follow_up (the white-label rule:
// nothing a company sends may be another company's):
//
//   { "en": { "contentSid": "HX…", "meta": { "name": "t2e_follow_up_en", "language": "en" },
//             "body": "Hello from Travel2Egypt. …" },
//     "es": { … }, "ja": { … } }
//
// The template is approved by WhatsApp once; each connection names it its own
// way: Twilio by its HX id, Meta by its name and language. A language holds
// one or both, and a send uses the one for the connection the company's
// number is on (lib/whatsapp.ts). `body` is the approved text, copied when
// the template is saved, so the inbox can show what was sent.
//
// Pure: the inbox and Settings screens import it. The Twilio lookup is in
// lib/whatsapp-templates-twilio.ts (server only); importing Twilio here put
// its fs/net/tls code into the browser bundle and broke the build.

export const FOLLOW_UP_LANGUAGES = ['en', 'es', 'ja'] as const
export type FollowUpLanguage = (typeof FOLLOW_UP_LANGUAGES)[number]

export const FOLLOW_UP_LANGUAGE_NAMES: Record<FollowUpLanguage, string> = {
  en: 'English',
  es: 'Spanish',
  ja: 'Japanese',
}

export interface FollowUpTemplate {
  /** Twilio's id, "HX…". */
  contentSid?: string
  /** Meta's name and language code ("en", "en_US"). */
  meta?: { name: string; language: string }
  body: string
}

export type FollowUpTemplates = Partial<Record<FollowUpLanguage, FollowUpTemplate>>

/** WhatsApp's customer-service window. */
export const WINDOW_HOURS = 24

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

/** A Meta language code: "en", "es", "en_US", "pt_BR". */
export function isMetaLanguage(v: unknown): v is string {
  return typeof v === 'string' && /^[a-z]{2,3}(_[A-Z]{2})?$/.test(v.trim())
}

/** The company's follow-up templates, from tenants.settings; anything malformed is left out. */
export function readFollowUpTemplates(settings: unknown): FollowUpTemplates {
  const raw = (settings as { whatsapp_templates?: { follow_up?: unknown } } | null)?.whatsapp_templates?.follow_up
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: FollowUpTemplates = {}
  for (const lang of FOLLOW_UP_LANGUAGES) {
    const t = (raw as Record<string, unknown>)[lang] as { contentSid?: unknown; meta?: { name?: unknown; language?: unknown }; body?: unknown } | undefined
    if (!t || typeof t.body !== 'string' || !t.body.trim()) continue
    const contentSid = isContentSid(t.contentSid) ? t.contentSid.trim() : undefined
    const meta = isMetaTemplateName(t.meta?.name) && isMetaLanguage(t.meta?.language)
      ? { name: t.meta.name.trim(), language: t.meta.language.trim() } : undefined
    if (contentSid || meta) out[lang] = { ...(contentSid && { contentSid }), ...(meta && { meta }), body: t.body }
  }
  return out
}

/** tenants.settings with the follow-up templates replaced, every other setting kept. */
export function withFollowUpTemplates(settings: unknown, templates: FollowUpTemplates): Record<string, unknown> {
  const base = settings && typeof settings === 'object' && !Array.isArray(settings) ? (settings as Record<string, unknown>) : {}
  const wt = base.whatsapp_templates && typeof base.whatsapp_templates === 'object' && !Array.isArray(base.whatsapp_templates)
    ? (base.whatsapp_templates as Record<string, unknown>)
    : {}
  return { ...base, whatsapp_templates: { ...wt, follow_up: templates } }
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

/**
 * The template's variables ({{1}}, {{2}} …) as Twilio's ContentVariables.
 * The drafted follow-ups have none; a company's own template may use {{1}}
 * for the client's first name. Returns null when a variable has no value —
 * WhatsApp refuses an empty one, so the send is refused with a reason instead.
 */
export function templateVariables(body: string, values: { clientFirstName?: string | null }): Record<string, string> | null {
  const used = [...new Set([...body.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map(m => m[1]))]
  const out: Record<string, string> = {}
  for (const n of used) {
    if (n === '1' && values.clientFirstName?.trim()) out['1'] = values.clientFirstName.trim()
    else return null
  }
  return out
}

/** The template text with its variables filled, as stored in the conversation. */
export function fillTemplate(body: string, variables: Record<string, string>): string {
  return body.replace(/\{\{\s*(\d+)\s*\}\}/g, (all, n: string) => variables[n] ?? all)
}
