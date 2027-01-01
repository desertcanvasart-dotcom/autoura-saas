// ============================================================================
// Which company a WhatsApp number belongs to
// ============================================================================
// Every number is a sender in the platform's one Twilio account. A company may
// have its own (tenants.whatsapp_number, migration 408, set by the Autoura
// team); a company without one sends from the shared number
// (TWILIO_WHATSAPP_FROM / TWILIO_WHATSAPP_NUMBER).
//
// Inbound: a message to a company's own number is that company's — a first-
// time sender included, and so is one to a number it had before
// (whatsapp_old_numbers). A message to any other number (the shared one) is
// filed only when there is proof it is exactly one company's contact, and
// held for a super admin otherwise (lib/whatsapp-shared-routing).
//
// Outbound: a company's own number when it has one. The shared number only
// for a company already on it (tenants.whatsapp_shared_number, migration
// 549): it is being retired, so no new company is switched on for it.

import { toConversationPhone } from './whatsapp-phone'
import { msg } from '@/lib/i18n/core'

const E164 = /^\+[1-9]\d{7,14}$/

/** The number as E.164 ("+2010…"), or null when it is not one. */
export function toWhatsAppE164(raw: unknown): string | null {
  const text = String(raw ?? '').trim().replace(/^whatsapp:/i, '')
  const number = toConversationPhone(text)
  return E164.test(number) ? number : null
}

/** Code running ahead of its migration: the column is not there yet (Postgres 42703, PostgREST PGRST204). */
export function columnMissing(error: { code?: string; message?: string } | null | undefined, column: string): boolean {
  return !!error && (error.code === '42703' || error.code === 'PGRST204') && String(error.message ?? '').includes(column)
}

/**
 * The numbers that send through Meta directly (docs/plans/META-WHATSAPP.md):
 * META_WHATSAPP_NUMBERS, comma-separated, changed on each number's move day.
 * Every other number keeps Twilio, so a company whose number has not moved
 * (Travel2Egypt until it connects itself) goes on as before.
 * WHATSAPP_PROVIDER=meta puts every number on Meta (once Twilio is closed).
 */
export function metaWhatsAppNumbers(): Set<string> {
  return new Set(String(process.env.META_WHATSAPP_NUMBERS ?? '')
    .split(/[,;\n]+/).map(toWhatsAppE164).filter((n): n is string => n !== null))
}

/** Which connection sends from this number. Meta lists every number as Connected while Twilio uses it, so only the list decides. */
export function providerForNumber(number: unknown): 'twilio' | 'meta' {
  if (process.env.WHATSAPP_PROVIDER === 'meta') return 'meta'
  const e164 = toWhatsAppE164(number)
  return e164 && metaWhatsAppNumbers().has(e164) ? 'meta' : 'twilio'
}

/** The platform's shared WhatsApp number, E.164, or null when none is set. */
export function sharedWhatsAppNumber(): string | null {
  return toWhatsAppE164(process.env.TWILIO_WHATSAPP_FROM || process.env.TWILIO_WHATSAPP_NUMBER)
}

// The service client's shape, as far as these lookups need it.
interface TenantsReader {
  from(table: 'tenants' | 'whatsapp_old_numbers'): {
    select(columns: string): {
      eq(column: string, value: string): {
        maybeSingle(): PromiseLike<{ data: unknown; error: { message: string; code?: string } | null }>
      }
    }
  }
}

/**
 * The company that owns the number a message was sent TO, now or before it
 * moved to a new one (migration 558: the old one still receives), or null when
 * no company does (the shared number). A failed lookup throws — the webhook asks
 * the provider to deliver again rather than file the message under nobody.
 */
export async function tenantForWhatsAppNumber(db: TenantsReader, toNumber: unknown): Promise<string | null> {
  const number = toWhatsAppE164(toNumber)
  if (!number) return null
  const { data, error } = await db.from('tenants').select('id').eq('whatsapp_number', number).maybeSingle()
  if (error) throw new Error(`WhatsApp number lookup: ${error.message}`)
  const owner = (data as { id?: string } | null)?.id
  // The shared number is never one company's, whatever it was before.
  if (owner || number === sharedWhatsAppNumber()) return owner ?? null

  const old = await db.from('whatsapp_old_numbers').select('tenant_id').eq('number', number).maybeSingle()
  // Code deployed ahead of migration 558: no table, so nobody has an old number.
  if (old.error && old.error.code !== '42P01' && old.error.code !== 'PGRST205') throw new Error(`old WhatsApp number lookup: ${old.error.message}`)
  return (old.data as { tenant_id?: string } | null)?.tenant_id ?? null
}

/** Why a company has no number to send from. */
export type NoSenderReason = 'no_number' | 'lookup_failed' | 'shared_not_set'

export type WhatsAppSender =
  | { from: string; own: boolean }
  | { from: null; reason: NoSenderReason }

/** What to tell the person whose send had no number to go from. */
export function noSenderMessage(reason: NoSenderReason): string {
  if (reason === 'no_number') {
    return msg('This company has no WhatsApp number yet. Ask the Autoura team to connect its own number.')
  }
  if (reason === 'lookup_failed') {
    return msg('Could not check which WhatsApp number this company sends from. Nothing was sent; please try again.')
  }
  return 'TWILIO_WHATSAPP_FROM not configured'
}

/**
 * The number a company's send goes from, and why there is none.
 *
 *   - its own number, when it has one;
 *   - the shared number, only for a company already on it
 *     (tenants.whatsapp_shared_number, migration 549). The shared number is
 *     being retired: a company never switched on has NO number, and its send
 *     is refused with a reason rather than quietly going from the shared one;
 *   - no company (a platform send): the shared number.
 *
 * A failed lookup sends nothing. It used to fall back to the shared number,
 * which for a company with its own number meant its customers heard from
 * another number, and now would also let any company onto the shared one.
 *
 * Before migration 549 is applied the column does not exist: then the old
 * rule holds (shared for everyone without a number), so deploying the code
 * ahead of the migration cuts nobody off.
 */
export async function whatsAppSenderDecision(db: TenantsReader | null, tenantId: string | null): Promise<WhatsAppSender> {
  const shared = sharedWhatsAppNumber()
  const sharedSender = (): WhatsAppSender =>
    shared ? { from: `whatsapp:${shared}`, own: false } : { from: null, reason: 'shared_not_set' }

  if (!tenantId) return sharedSender()
  if (!db) return { from: null, reason: 'lookup_failed' }

  let row: { whatsapp_number?: string | null; whatsapp_shared_number?: boolean | null } | null
  let flagKnown = true
  try {
    let result = await db.from('tenants').select('whatsapp_number, whatsapp_shared_number').eq('id', tenantId).maybeSingle()
    if (result.error && /whatsapp_shared_number/.test(result.error.message)) {
      flagKnown = false
      result = await db.from('tenants').select('whatsapp_number').eq('id', tenantId).maybeSingle()
    }
    if (result.error) throw new Error(result.error.message)
    row = result.data as typeof row
  } catch (error) {
    console.error('WhatsApp sender lookup failed — nothing sent:', (error as Error).message)
    return { from: null, reason: 'lookup_failed' }
  }

  const own = toWhatsAppE164(row?.whatsapp_number)
  if (own) return { from: `whatsapp:${own}`, own: true }
  if (flagKnown && row?.whatsapp_shared_number !== true) return { from: null, reason: 'no_number' }
  return sharedSender()
}

/** The "from" as Twilio wants it ("whatsapp:+…"), or null when the company has none (whatsAppSenderDecision says why). */
export async function whatsAppSenderFor(db: TenantsReader | null, tenantId: string | null): Promise<string | null> {
  return (await whatsAppSenderDecision(db, tenantId)).from
}

/**
 * A number the Autoura team may give a company: E.164, or blank to remove it
 * (the company then sends from the shared number only if it was already on
 * it, migration 549). Never the shared number itself — every company
 * without its own already sends from it, and the one that "owned" it would
 * receive everyone's replies.
 */
export function checkTenantWhatsAppNumber(raw: unknown):
  | { ok: true; number: string | null }
  | { ok: false; status: number; error: string } {
  if (raw === null || raw === undefined || String(raw).trim() === '') return { ok: true, number: null }
  const number = toWhatsAppE164(raw)
  if (!number) {
    return { ok: false, status: 400, error: 'Enter the number in international form, with its country code (e.g. +81 3 1234 5678).' }
  }
  if (number === sharedWhatsAppNumber()) {
    return { ok: false, status: 409, error: 'That is the shared platform number — every company without its own number already uses it.' }
  }
  return { ok: true, number }
}

export type WhatsAppSenderCheck =
  | { ok: true; status: string }
  | { ok: false; reason: 'not_found' | 'not_online' | 'unavailable'; error: string }

/** Twilio sender statuses a number can send and receive in. */
const LIVE_SENDER = new Set(['ONLINE', 'ONLINE:UPDATING'])

/**
 * Whether the number is a WhatsApp sender in the platform's Twilio account,
 * and live — so a typo, or a number never registered, is refused when it is
 * saved rather than found later as failed sends and lost replies.
 */
export async function checkWhatsAppSender(
  number: string,
  listSenders: () => Promise<Array<{ senderId: string; status: string }>>
): Promise<WhatsAppSenderCheck> {
  let senders: Array<{ senderId: string; status: string }>
  try {
    senders = await listSenders()
  } catch (error) {
    return { ok: false, reason: 'unavailable', error: `Could not check the number with Twilio: ${(error as Error).message}` }
  }
  const sender = senders.find(s => toWhatsAppE164(s.senderId) === number)
  if (!sender) {
    return { ok: false, reason: 'not_found', error: `${number} is not a WhatsApp sender in your Twilio account. Check the number, or register it in Twilio first.` }
  }
  const status = String(sender.status || '').toUpperCase()
  if (!LIVE_SENDER.has(status)) {
    return { ok: false, reason: 'not_online', error: `${number} is in your Twilio account but not live yet (status: ${status || 'unknown'}). It cannot send or receive until Twilio shows it ONLINE.` }
  }
  return { ok: true, status }
}
