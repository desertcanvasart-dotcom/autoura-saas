// ============================================
// The contract's deposit and payment sentence
// ============================================
// Apart from ./contract-terms because every document's letterhead needs this
// sentence (./company-identity): imported from there, the whole contract was
// copied into each part of the app that draws a letterhead.

import { DEFAULT_DEPOSIT_PERCENT } from '@/lib/bookings/deposit-rule'
import { fill, packFor } from '@/lib/customer-language/packs'
import type { ContractLanguage } from '@/lib/customer-language/contract-words'

// The same default a booking's deposit falls back to, so the contract asks for
// what the booking will (it said 10% while bookings asked 30%).
export { DEFAULT_DEPOSIT_PERCENT }

export const clean = (s: string | null | undefined) => (s ?? '').trim()

export interface ContractSettings {
  /** Where the operator runs its trips, e.g. "Egypt". */
  operatingCountry?: string | null
  /** e.g. "Egyptian law" or "the laws of England and Wales". */
  governingLaw?: string | null
  /** Settings → Organization → deposit; the contract's default. */
  depositPercent?: number | null
}

/** The settings as the tenant row holds them (select('*') or a narrower read). */
export function contractSettingsFromTenant(t: {
  operating_country?: string | null
  contract_governing_law?: string | null
  deposit_percent?: number | string | null
} | null | undefined): ContractSettings {
  const deposit = t?.deposit_percent
  return {
    operatingCountry: typeof t?.operating_country === 'string' ? t.operating_country : null,
    governingLaw: typeof t?.contract_governing_law === 'string' ? t.contract_governing_law : null,
    depositPercent: deposit === null || deposit === undefined || deposit === '' ? null : Number(deposit),
  }
}

export function contractDepositPercent(s: ContractSettings): number {
  const p = s.depositPercent
  return typeof p === 'number' && Number.isFinite(p) && p >= 0 && p <= 100 ? p : DEFAULT_DEPOSIT_PERCENT
}

/** A language's clauses; null (so English) when they are not loaded. */
export const clausesIn = (language: ContractLanguage) => (language === 'en' ? null : packFor(language)?.terms ?? null)
/** The country is typed in Settings; the usual English ones are translated. */
export const countryIn = (country: string, language: ContractLanguage) => clausesIn(language)?.countries[country] ?? country

/** The default payment-terms sentence for a deposit and the operator's country. */
export function paymentTermsText(depositPercent: number, s: ContractSettings, language: ContractLanguage = 'en'): string {
  const country = countryIn(clean(s.operatingCountry), language)
  const own = clausesIn(language)
  if (own) return fill(country ? own.depositOnArrival : own.depositBeforeStart, { p: depositPercent, country })
  const balance = country
    ? `The remaining balance is to be paid upon arrival in ${country}.`
    : 'The remaining balance is to be paid before the tour starts.'
  return `A ${depositPercent}% deposit is required at the time of booking to secure the reservation. ${balance}`
}
