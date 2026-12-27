// A new WhatsApp template, checked before it goes to Meta for approval
// (Settings › WhatsApp › Templates). Pure: the screen and the route share it.
//
// Meta's rules, so a template is not refused for something we can see first:
// - name: lower-case letters, digits and underscores, up to 512
// - body: up to 1024 characters, variables {{1}}, {{2}} … in order, none
//   at the very start or end, and a sample value for each (Meta asks for
//   samples so its reviewers can read the message)

export const TEMPLATE_CATEGORIES = ['UTILITY', 'MARKETING'] as const
export type TemplateCategory = (typeof TEMPLATE_CATEGORIES)[number]

export const TEMPLATE_LANGUAGES: Array<{ code: string; name: string }> = [
  { code: 'en', name: 'English' },
  { code: 'en_US', name: 'English (US)' },
  { code: 'en_GB', name: 'English (UK)' },
  { code: 'es', name: 'Spanish' },
  { code: 'ja', name: 'Japanese' },
  { code: 'fr', name: 'French' },
  { code: 'de', name: 'German' },
  { code: 'it', name: 'Italian' },
  { code: 'pt_BR', name: 'Portuguese (Brazil)' },
  { code: 'nl', name: 'Dutch' },
  { code: 'ru', name: 'Russian' },
  { code: 'zh_CN', name: 'Chinese (simplified)' },
  { code: 'ko', name: 'Korean' },
  { code: 'ar', name: 'Arabic' },
]

export const BODY_LIMIT = 1024

export interface NewTemplate {
  name: string
  language: string
  category: TemplateCategory
  body: string
  /** A sample for each variable, in order: {{1}} first. */
  examples: string[]
}

/** The variable numbers in a body, in the order they appear. */
export function bodyVariables(body: string): number[] {
  return [...body.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map(m => Number(m[1]))
}

/** How many sample values the body needs: its highest variable. */
export function examplesNeeded(body: string): number {
  return Math.max(0, ...bodyVariables(body))
}

/** The template, tidied, or the first reason Meta would refuse it. */
export function checkNewTemplate(raw: unknown): { ok: true; template: NewTemplate } | { ok: false; error: string } {
  const r = (raw ?? {}) as Record<string, unknown>
  const name = String(r.name ?? '').trim()
  const language = String(r.language ?? '').trim()
  const category = String(r.category ?? '').trim().toUpperCase()
  const body = String(r.body ?? '').trim()
  const examples = (Array.isArray(r.examples) ? r.examples : []).map(e => String(e ?? '').trim())

  if (!/^[a-z0-9_]{1,512}$/.test(name)) return { ok: false, error: 'The name can only have lower-case letters, digits and underscores, like booking_follow_up.' }
  if (!TEMPLATE_LANGUAGES.some(l => l.code === language)) return { ok: false, error: 'Choose a language from the list.' }
  if (!(TEMPLATE_CATEGORIES as readonly string[]).includes(category)) return { ok: false, error: 'Choose Utility or Marketing.' }
  if (!body) return { ok: false, error: 'Write the message.' }
  if (body.length > BODY_LIMIT) return { ok: false, error: `The message is ${body.length} characters; WhatsApp allows ${BODY_LIMIT}.` }

  const used = bodyVariables(body)
  const highest = examplesNeeded(body)
  for (let n = 1; n <= highest; n++) {
    if (!used.includes(n)) return { ok: false, error: `The message uses {{${highest}}} but not {{${n}}}. Number the blanks 1, 2, 3 … with none missing.` }
  }
  if (/^\{\{\s*\d+\s*\}\}/.test(body) || /\{\{\s*\d+\s*\}\}[.!?]?$/.test(body)) {
    return { ok: false, error: 'WhatsApp refuses a message that starts or ends with a blank. Add a word before or after it.' }
  }
  const samples = examples.slice(0, highest)
  if (samples.length < highest || samples.some(s => !s)) return { ok: false, error: 'Give a sample for each blank, so WhatsApp can read the message.' }

  return { ok: true, template: { name, language, category: category as TemplateCategory, body, examples: samples } }
}

/** The request Meta's message_templates endpoint takes. */
export function metaTemplatePayload(t: NewTemplate) {
  return {
    name: t.name,
    language: t.language,
    category: t.category,
    components: [{
      type: 'BODY',
      text: t.body,
      ...(t.examples.length && { example: { body_text: [t.examples] } }),
    }],
  }
}
