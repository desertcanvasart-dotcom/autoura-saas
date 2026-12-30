// ============================================
// The fixed wording of the travel contract (page, PDF and WhatsApp)
// ============================================
// The clauses themselves are in lib/contract-terms; this is everything around
// them. English and Spanish; any other language gets the whole contract in
// English. TO CHECK: es (drafted 2026-12-30; the owner reads it, and the
// clauses should be read by someone legally qualified).

import { formatDateOnly } from '@/lib/date-utils'
import { tripPartyText, type TripParty } from '@/lib/quotes/quote-travellers'
import type { CustomerLanguage } from './languages'

export type ContractLanguage = 'en' | 'es'
export const CONTRACT_LANGUAGES: Array<{ code: ContractLanguage; label: string }> = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
]
export const contractLanguage = (language: CustomerLanguage | string | null | undefined): ContractLanguage =>
  language === 'es' ? 'es' : 'en'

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

const ES: ContractWords = {
  locale: 'es-ES', title: 'Contrato de viaje', dated: 'Fecha: {date}', contractNumber: 'N.º de contrato', date: 'Fecha',
  parties: 'Partes', serviceProvider: 'Prestador del servicio', noOperator: '(operador no indicado)', address: 'Dirección',
  website: 'Sitio web', licenseNo: 'N.º de licencia', client: 'Cliente', clients: 'Cliente(s)', primaryTraveller: 'Viajero principal',
  email: 'Correo', travellers: 'Viajeros', travellerCount: 'Número de viajeros',
  persons: n => `${n} persona${n === 1 ? '' : 's'}`,
  tourDetails: 'Datos del viaje', tour: 'Viaje', tourPackage: 'Viaje', startDate: 'Fecha de inicio', endDate: 'Fecha de fin',
  duration: 'Duración total', days: n => `${n} día${n === 1 ? '' : 's'}`, dates: 'Fechas', destinations: 'Destinos',
  financialTerms: 'Condiciones económicas', totalPrice: 'Precio total', totalPackagePrice: 'Precio total del viaje', payment: 'Pago',
  paymentSchedule: 'Calendario de pagos', perPerson: (each, n) => `${each} por persona × ${n} ${n === 1 ? 'viajero' : 'viajeros'}`,
  forParty: party => `para ${party}`, inclusions: 'Qué incluye', included: 'Incluido', exclusions: 'Qué no incluye',
  notIncluded: 'No incluido', cancellationPolicy: 'Política de cancelación', standardCancellation: 'Política general de cancelación',
  cancellationIntro: 'Se aplican los siguientes gastos de cancelación desde la fecha en que se recibe el aviso por escrito:',
  flightCancellation: 'Cancelación de vuelos', flightPolicy: 'Política de cancelación de vuelos', noShow: 'No presentación',
  forceMajeure: 'Fuerza mayor', terms: 'Términos y condiciones', specialNotes: 'Notas especiales', signatures: 'Firmas',
  acceptance: 'Con su firma, ambas partes declaran haber leído y entendido este contrato y aceptan quedar obligadas por sus términos y condiciones.',
  clientAcceptance: 'Aceptación del cliente', signatureDate: 'Fecha', effectiveDate: 'Entrada en vigor del contrato',
  effectiveText: 'Al recibirse el contrato firmado y el pago del depósito', expiration: 'Fin del contrato',
  expirationText: '{date} (finalización de los servicios del viaje)',
  dear: 'Estimado/a {name}:', valuedGuest: 'cliente', yourTour: 'Su viaje', ready: '¡El contrato de su viaje está listo!',
  details: 'Datos del contrato', total: 'Total', review: 'Lea con atención el contrato adjunto.', nextSteps: 'Próximos pasos',
  steps: ['Revise los términos y condiciones', 'Firme el contrato', 'Envíenos la copia firmada', 'Realice el pago'],
  questions: 'Si tiene alguna pregunta, escríbanos sin compromiso.', lookingForward: '¡Le deseamos un viaje inolvidable!',
  bestRegards: 'Un cordial saludo', team: 'El equipo de {company}', yourTeam: 'Su equipo de viajes',
}

export const CONTRACT_WORDS: Record<ContractLanguage, ContractWords> = { en: EN, es: ES }

/** A date written out in the contract's language. */
export const contractDate = (value: string | null | undefined, language: ContractLanguage) =>
  formatDateOnly(value, CONTRACT_WORDS[language].locale, { day: 'numeric', month: 'long', year: 'numeric' })

/** "2 adults, 1 child (7)" in the contract's language; null without children. */
export function contractPartyText(trip: TripParty | null | undefined, language: ContractLanguage): string | null {
  const english = tripPartyText(trip)
  if (language === 'en' || !english) return english
  const adults = Math.floor(Number(trip?.num_adults) || 0)
  const children = Math.floor(Number(trip?.num_children) || 0)
  const ages = (Array.isArray(trip?.child_ages) ? trip.child_ages : []).slice(0, children)
  const known = ages.filter((a): a is number => typeof a === 'number' && Number.isFinite(a) && a >= 0)
  const list = known.length === children ? ` (${known.map(a => (a < 1 ? 'menor de 1 año' : String(Math.floor(a)))).join(', ')})` : ''
  return `${adults} adulto${adults === 1 ? '' : 's'}, ${children} niño${children === 1 ? '' : 's'}${list}`
}
