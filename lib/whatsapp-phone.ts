// ============================================
// The WhatsApp conversation key — one number, one spelling
// ============================================
// The inbound webhook keys whatsapp_conversations by the sender's number with
// a leading "+" (Twilio's "whatsapp:+2010…"). The app stored whatever the
// agency typed, minus punctuation — "2010…" without the "+" — so the
// customer's first reply found no conversation and opened a second one
// (documents audit, round 12). Every conversation write and lookup goes
// through toConversationPhone(); conversationPhoneKeys() also finds the rows
// stored the old way.

import { msg } from './i18n/core'

/**
 * Somebody with a WhatsApp username can write without their number. Meta then
 * sends only its ID for them ("EG.1349…"), which stands where the number
 * would until a message brings it (migration 564).
 */
const USER_ID = /^[A-Z]{2}(\.ENT)?\.[A-Za-z0-9]{1,128}$/
/** Marked, so that "not an ID" still leaves a string. */
type WhatsAppUserId = string & { readonly __whatsAppUserId: true }
export const isWhatsAppUserId = (v: unknown): v is WhatsAppUserId => typeof v === 'string' && USER_ID.test(v)

/** The phone number of a chat, or null when WhatsApp gave none. */
export const chatPhone = (address: string | null | undefined): string | null =>
  !address || isWhatsAppUserId(address) ? null : address

/** What stands in for a number nobody gave. Alerts are saved with it in English; lib/bell-words.ts says it in the reader's language. */
export const NO_PHONE_SHARED = msg('No phone number shared')

/** The same, for people to read; a screen passes its t(). */
export const chatPhoneText = (address: string | null | undefined, t: (english: string) => string = s => s): string =>
  chatPhone(address) ?? t(NO_PHONE_SHARED)

/**
 * E.164 with a leading "+": punctuation dropped, "00" read as the
 * international prefix. A number that still starts with a trunk "0" has no
 * country to go with it and is returned as digits only — it cannot be made
 * E.164 here (lib/whatsapp.ts internationalNumber() resolves those with the
 * tenant's country first). A WhatsApp ID stays as it is.
 */
export function toConversationPhone(number: string | null | undefined): string {
  if (isWhatsAppUserId(number)) return number
  const compact = String(number ?? '').trim().replace(/[^\d+]/g, '')
  const digits = compact.replace(/\+/g, '')
  if (!digits) return ''
  if (compact.startsWith('+')) return '+' + digits
  if (digits.startsWith('00')) return '+' + digits.slice(2)
  if (digits.startsWith('0')) return digits
  return '+' + digits
}

/** The stored spellings one conversation may carry: "+2010…" and the legacy "2010…". */
export function conversationPhoneKeys(number: string | null | undefined): string[] {
  const key = toConversationPhone(number)
  if (!key) return []
  return key.startsWith('+') ? [key, key.slice(1)] : [key]
}
