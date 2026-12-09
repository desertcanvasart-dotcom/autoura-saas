// ============================================
// Traveller accounts — sign in to one company with a one-time code
// ============================================
// docs/plans/TRAVELLER-ACCOUNT.md (decisions 2026-12-09), migration 520.
// Pure rules shared by the routes, the pages and the tests. The code and
// session mechanics are the supplier sign-in's (lib/supplier-accounts.ts):
// 6 digits, 10 minutes, 5 tries, 3 sends per 15 minutes, hashed; sessions of
// 30 days, hashed, revocable. Travellers are never tenant users.

import { formatPhoneForWhatsApp } from '@/lib/communication-utils'
export {
  CODE_MAX_SENDS, CODE_SEND_WINDOW_MINUTES, SESSION_DAYS,
  canSendCode, canTryCode, checkLoginCode, codeExpiry, generateLoginCode, generateSessionToken,
  hashLoginCode, hashSessionToken, isSessionLive, sessionExpiry,
} from '@/lib/supplier-accounts'

export type IdentityKind = 'email' | 'phone'
export interface Identity { kind: IdentityKind; value: string }

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

/**
 * What the traveller typed: an email address (lower-cased), or a phone
 * number in international form (digits, with the country code).
 */
export function normalizeIdentity(input: unknown): { ok: true; identity: Identity } | { ok: false; error: string } {
  const raw = typeof input === 'string' ? input.trim() : ''
  if (!raw) return { ok: false, error: 'Type your email address or WhatsApp number' }
  if (raw.includes('@')) {
    const email = raw.toLowerCase()
    return EMAIL.test(email) && email.length <= 254
      ? { ok: true, identity: { kind: 'email', value: email } }
      : { ok: false, error: 'That email address does not look right' }
  }
  const compact = raw.replace(/[\s\-().]/g, '')
  const intl = compact.startsWith('+') ? compact.slice(1) : compact.startsWith('00') ? compact.slice(2) : null
  if (intl === null || !/^[0-9]{8,15}$/.test(intl)) {
    return { ok: false, error: 'Type your number with the country code, for example +44 7700 900123' }
  }
  return { ok: true, identity: { kind: 'phone', value: intl } }
}

/** Does a stored number (any format) mean this international number? */
export function phoneMatches(stored: string | null | undefined, phone: string, country: string | null | undefined): boolean {
  if (!stored || !stored.trim()) return false
  return formatPhoneForWhatsApp(stored, country) === phone
}

/** Does a stored email mean this (lower-cased) address? Exact, case aside. */
export function emailMatches(stored: string | null | undefined, email: string): boolean {
  return !!stored && stored.trim().toLowerCase() === email
}

/** A narrowing pattern for a phone column: the last 9 digits, any formatting between them. */
export function phoneSearchPattern(phone: string): string {
  return `%${phone.slice(-9).split('').join('%')}%`
}

/** One cookie per company: a traveller may be signed in to two companies on the app's own address. */
export function travellerCookieName(tenantId: string): string {
  return `autoura_traveller_${tenantId.replace(/[^0-9a-f]/gi, '').slice(0, 32)}`
}

export const travellerCookie = (tenantId: string, token: string, maxAgeSeconds: number) => ({
  name: travellerCookieName(tenantId),
  value: token,
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: maxAgeSeconds,
})

/** The company's switch (Settings › Customer pages): off unless turned on (decision 3). */
export function travellerAccountsOn(customerPage: unknown): boolean {
  return !!customerPage && typeof customerPage === 'object' && (customerPage as Record<string, unknown>).travellerAccounts === true
}

/** Where a company's travellers sign in: its trip address, else the app's own with the company in the path. */
export function myTripsUrl(base: string, tenantId: string, onTripAddress: boolean): string {
  const b = base.replace(/\/+$/, '')
  return onTripAddress ? `${b}/my-trips` : `${b}/my-trips/${tenantId}`
}

/** The answer to every code request, known traveller or not: nobody can probe who travels with a company. */
export const SAME_ANSWER = 'If we have your trips under this address, a code is on its way. It works for 10 minutes. No email? Check your spam folder.'

/** The address the code went to, for the codes table. */
export function codeChannel(kind: IdentityKind, whatsAppCodes: boolean): 'email' | 'whatsapp' | null {
  if (kind === 'email') return 'email'
  return whatsAppCodes ? 'whatsapp' : null
}
