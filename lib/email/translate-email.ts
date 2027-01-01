// ============================================
// Translate an incoming email for the team member reading it
// ============================================
// The email twin of the WhatsApp inbox's "Translate": a customer writes in
// Spanish or Japanese, a team member reads it in their own language. Only the
// new part of the email is translated — the earlier messages a mail client
// quotes underneath ("On … wrote:", "El … escribió:", "> …") are the thread
// the reader already has, and translating them again on every reply would
// cost more each time. Reading only: nothing is stored, nothing is sent.

import { msg } from '@/lib/i18n/core'

/** Languages a reader can pick (the WhatsApp inbox's list). */
export const READ_LANGUAGES = [
  { code: 'en', name: msg('English') },
  { code: 'es', name: msg('Spanish') },
  { code: 'fr', name: msg('French') },
  { code: 'de', name: msg('German') },
  { code: 'it', name: msg('Italian') },
  { code: 'pt', name: msg('Portuguese') },
  { code: 'ru', name: msg('Russian') },
  { code: 'zh', name: msg('Chinese') },
  { code: 'ja', name: msg('Japanese') },
  { code: 'ar', name: msg('Arabic') },
  { code: 'nl', name: msg('Dutch') },
  { code: 'pl', name: msg('Polish') },
  { code: 'tr', name: msg('Turkish') },
  { code: 'hi', name: msg('Hindi') },
  { code: 'th', name: msg('Thai') },
] as const

export type ReadLanguage = (typeof READ_LANGUAGES)[number]['code']

export function readLanguage(code: unknown): (typeof READ_LANGUAGES)[number] {
  return READ_LANGUAGES.find(l => l.code === code) ?? READ_LANGUAGES[0]
}

/** Longest new part of an email that is translated. */
export const MAX_TRANSLATE_EMAIL_CHARS = 15_000

/** Lines that start the quoted earlier message, in the languages we see. */
const QUOTE_HEADERS: RegExp[] = [
  /^\s*On .{3,300}wrote:\s*$/im,                       // English (Gmail, Apple Mail)
  /^\s*El .{3,300}escribió:\s*$/im,                    // Spanish
  /^\s*Le .{3,300}a écrit\s*:\s*$/im,                  // French
  /^\s*Am .{3,300}schrieb .{0,200}:\s*$/im,            // German
  /^\s*Il giorno .{3,300}ha scritto:\s*$/im,           // Italian
  /^\s*Em .{3,300}escreveu:\s*$/im,                    // Portuguese
  /^.{3,300}(のメッセージ|が書きました)\s*[:：]\s*$/m,  // Japanese
  /^\s*-{2,}\s*(Original Message|Mensaje original|Message d'origine|Ursprüngliche Nachricht|元のメッセージ)\s*-{2,}\s*$/im,
  /^\s*From: .+\n\s*(Sent|Date): .+/im,               // Outlook header block
]

/**
 * The new part of an email: everything above the first quoted earlier
 * message. `trimmed` says something was left out.
 */
export function latestReplyText(text: string): { text: string; trimmed: boolean } {
  const full = String(text ?? '').replace(/\r\n/g, '\n')
  let cut = full.length
  for (const re of QUOTE_HEADERS) {
    const m = re.exec(full)
    if (m && m.index > 0 && m.index < cut) cut = m.index
  }
  // A run of "> " lines.
  const quoted = /^(>.*\n?){2,}/m.exec(full)
  if (quoted && quoted.index > 0 && quoted.index < cut) cut = quoted.index
  const head = full.slice(0, cut).trim()
  if (!head) return { text: full.trim(), trimmed: false } // all quote: translate what there is
  return { text: head, trimmed: cut < full.length && Boolean(full.slice(cut).trim()) }
}

/** The system prompt and the user turn for one translation. */
export function buildTranslatePrompt(text: string, target: string): { system: string; user: string } {
  const lang = readLanguage(target).name
  const system = `You translate emails that customers send to a travel company, so a team member can read them in ${lang}.
- Translate faithfully and completely: every date, time, price, number, name, place and question exactly as written. Add nothing, explain nothing, summarise nothing.
- Keep the paragraph breaks and any list structure. Plain text only.
- Names of people, hotels and sites stay as written (add the ${lang} form in brackets only when it helps).
- If the email is already in ${lang}, return it unchanged.

Reply with JSON only, no code fence:
{"source_language": "<the email's language, in English, e.g. Spanish>", "translation": "<the ${lang} text>"}`
  return { system, user: text }
}

/** The model's JSON reply → the translation; null when unusable. */
export function parseTranslateReply(raw: string): { translation: string; sourceLanguage: string | null } | null {
  const text = String(raw ?? '').trim().replace(/^```(?:json)?\s*\n?/i, '').replace(/\n?```\s*$/i, '').trim()
  const json = text.match(/\{[\s\S]*\}/)?.[0]
  if (!json) return null
  try {
    const parsed = JSON.parse(json)
    const translation = typeof parsed?.translation === 'string' ? parsed.translation.replace(/\n{3,}/g, '\n\n').trim() : ''
    if (!translation) return null
    const sourceLanguage = typeof parsed?.source_language === 'string' && parsed.source_language.trim() ? parsed.source_language.trim() : null
    return { translation, sourceLanguage }
  } catch {
    return null
  }
}
