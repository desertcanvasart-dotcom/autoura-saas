// ============================================
// The fixed wording of the travel contract (page, PDF and WhatsApp)
// ============================================
// The clauses themselves are in lib/contract-terms; this is everything around
// them. English is here, Spanish, French and Japanese in public/locales/<code>/documents.json
// (./packs);
// any other language gets the whole contract in English. TO CHECK: es (drafted
// 2026-12-30), fr and ja (2027-01-02); the owner reads them, and the clauses should
// be read by someone legally qualified.

import { formatDateOnly } from '@/lib/date-utils'
import { tripPartyText, type TripParty } from '@/lib/quotes/quote-travellers'
import type { CustomerLanguage } from './languages'
import { LOCALES } from './locales'
import { fill, packFor, plural } from './packs'

export type ContractLanguage = 'en' | 'es' | 'fr' | 'ja'
export const CONTRACT_LANGUAGES: Array<{ code: ContractLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'ja', label: '日本語' },
]
export const contractLanguage = (language: CustomerLanguage | string | null | undefined): ContractLanguage =>
  CONTRACT_LANGUAGES.find(l => l.code === language)?.code ?? 'en'

export interface ContractWords {
  locale: string
  title: string
  dated: string // "Dated {date}"
  contractNumber: string
  date: string
  parties: string
  serviceProvider: string
  noOperator: string
  address: string
  website: string
  licenseNo: string
  client: string
  clients: string
  primaryTraveller: string
  email: string
  travellers: string
  travellerCount: string
  persons: (n: number) => string
  tourDetails: string
  tour: string
  tourPackage: string
  startDate: string
  endDate: string
  duration: string
  days: (n: number) => string
  dates: string
  destinations: string
  financialTerms: string
  totalPrice: string
  totalPackagePrice: string
  payment: string
  paymentSchedule: string
  perPerson: (each: string, n: number) => string
  forParty: (party: string) => string
  inclusions: string
  included: string
  exclusions: string
  notIncluded: string
  cancellationPolicy: string
  standardCancellation: string
  cancellationIntro: string
  flightCancellation: string
  flightPolicy: string
  noShow: string
  forceMajeure: string
  terms: string
  specialNotes: string
  signatures: string
  acceptance: string
  clientAcceptance: string
  signatureDate: string
  effectiveDate: string
  effectiveText: string
  expiration: string
  expirationText: string // "{date} (completion of tour services)"
  // WhatsApp
  dear: string
  valuedGuest: string
  yourTour: string
  ready: string
  details: string
  total: string
  review: string
  nextSteps: string
  steps: string[]
  questions: string
  lookingForward: string
  bestRegards: string
  team: string
  yourTeam: string
}

const EN: ContractWords = {
  locale: 'en-GB', title: 'Travel Contract', dated: 'Dated {date}', contractNumber: 'Contract Number', date: 'Date',
  parties: 'Parties', serviceProvider: 'Service Provider', noOperator: '(operator not specified)', address: 'Address',
  website: 'Website', licenseNo: 'License No.', client: 'Client', clients: 'Client(s)', primaryTraveller: 'Primary Traveler',
  email: 'Email', travellers: 'Travelers', travellerCount: 'Number of Travelers',
  persons: n => `${n} person${n === 1 ? '' : 's'}`,
  tourDetails: 'Tour details', tour: 'Tour', tourPackage: 'Tour Package', startDate: 'Tour Start Date', endDate: 'Tour End Date',
  duration: 'Total Duration', days: n => `${n} day${n === 1 ? '' : 's'}`, dates: 'Dates', destinations: 'Destinations',
  financialTerms: 'Financial terms', totalPrice: 'Total price', totalPackagePrice: 'Total Package Price', payment: 'Payment',
  paymentSchedule: 'Payment schedule', perPerson: (each, n) => `${each} per person × ${n} ${n === 1 ? 'traveler' : 'travelers'}`,
  forParty: party => `for ${party}`, inclusions: 'Inclusions', included: "What's Included", exclusions: 'Exclusions',
  notIncluded: "What's Not Included", cancellationPolicy: 'Cancellation policy', standardCancellation: 'Standard Cancellation Policy',
  cancellationIntro: 'The following cancellation charges apply from the date written notice is received:',
  flightCancellation: 'Flight cancellation', flightPolicy: 'Flight Cancellation Policy', noShow: 'No-show policy',
  forceMajeure: 'Force majeure', terms: 'Terms and conditions', specialNotes: 'Special notes', signatures: 'Signatures',
  acceptance: 'By signing below, both parties acknowledge they have read, understood, and agree to be bound by the terms and conditions of this contract.',
  clientAcceptance: 'Client Acceptance', signatureDate: 'Date', effectiveDate: 'Contract Effective Date',
  effectiveText: 'Upon receipt of signed contract and deposit payment', expiration: 'Contract Expiration',
  expirationText: '{date} (completion of tour services)',
  dear: 'Dear {name},', valuedGuest: 'Valued Guest', yourTour: 'Your tour', ready: 'Your tour contract is ready!',
  details: 'Contract Details', total: 'Total', review: 'Please review the attached contract carefully.', nextSteps: 'Next Steps',
  steps: ['Review all terms and conditions', 'Sign the contract', 'Return signed copy to us', 'Complete payment'],
  questions: "If you have any questions, please don't hesitate to reach out!", lookingForward: 'Looking forward to your adventure!',
  bestRegards: 'Best regards', team: '{company} Team', yourTeam: 'Your travel team',
}

/** The contract's words; wholly English when the language's are not loaded. */
export function contractWords(language: ContractLanguage): ContractWords {
  const own = language === 'en' ? null : packFor(language)?.contract
  if (!own) return EN
  return {
    ...(own as unknown as ContractWords),
    locale: LOCALES[language],
    persons: n => fill(plural(own.persons, n), { n }),
    days: n => fill(plural(own.days, n), { n }),
    perPerson: (each, n) => fill(plural(own.perPerson, n), { each, n }),
    forParty: party => fill(own.forParty, { party }),
  }
}

export const CONTRACT_WORDS_EN = EN

/** A date written out in the contract's language. */
export const contractDate = (value: string | null | undefined, language: ContractLanguage) =>
  formatDateOnly(value, contractWords(language).locale, { day: 'numeric', month: 'long', year: 'numeric' })

/** "2 adults, 1 child (7)" in the contract's language; null without children. */
export function contractPartyText(trip: TripParty | null | undefined, language: ContractLanguage): string | null {
  const english = tripPartyText(trip)
  const own = language === 'en' ? null : packFor(language)?.contract.party
  if (!own || !english) return english
  const adults = Math.floor(Number(trip?.num_adults) || 0)
  const children = Math.floor(Number(trip?.num_children) || 0)
  const ages = (Array.isArray(trip?.child_ages) ? trip.child_ages : []).slice(0, children)
  const japanese = language === 'ja'
  const comma = japanese ? '、' : ', '
  const known = ages.filter((a): a is number => typeof a === 'number' && Number.isFinite(a) && a >= 0)
  const list = known.length === children ? ` (${known.map(a => (a < 1 ? own.underOne : `${Math.floor(a)}${japanese ? '歳' : ''}`)).join(comma)})` : ''
  return `${fill(plural(own.adults, adults), { n: adults })}${comma}${fill(plural(own.children, children), { n: children })}${list}`
}
