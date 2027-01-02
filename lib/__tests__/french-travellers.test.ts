// What a French-speaking traveller receives: every fixed phrase that exists in
// Spanish exists in French, with the same blanks, and no English is left.

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import '@/lib/customer-language/document-language-server'
import { confirmationEmail, confirmationText } from '@/lib/bookings/confirmation-message'
import { buildClientDayMessage } from '@/lib/bookings/client-day-message'
import { reviewLanguage, reviewMessage } from '@/lib/bookings/review-request'
import { buildPickupMessage } from '@/lib/notify/pickup-message'
import { defaultContractTerms, governingLawNote, standardTerms } from '@/lib/contract-terms'
import { bookingMessageWords } from '@/lib/customer-language/booking-message-words'
import { contractDate, contractLanguage, contractPartyText, contractWords } from '@/lib/customer-language/contract-words'
import { documentText } from '@/lib/customer-language/document-words'
import { ITINERARY_ES, ITINERARY_FR, mapWords } from '@/lib/customer-language/itinerary-words'
import {
  SIGN_IN_ANSWERS_ES, SIGN_IN_ANSWERS_FR, browserLanguage, codeEmail, signInAnswer, travellerPageWords,
} from '@/lib/customer-language/traveller-page-words'
import { PLAN_ANSWER_ERRORS_ES, PLAN_ANSWER_ERRORS_FR, planDate, planLanguage, planWords } from '@/lib/customer-language/trip-plan-words'

const blanks = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort()
function sameShape(a: unknown, b: unknown, at = ''): void {
  if (typeof a === 'string') {
    expect(typeof b, at).toBe('string')
    expect(blanks(b as string), at).toEqual(blanks(a))
    return
  }
  expect(Object.keys(b as object).sort(), at).toEqual(Object.keys(a as object).sort())
  for (const k of Object.keys(a as object)) sameShape((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], `${at}.${k}`)
}

const booking = {
  booking_number: 'BK-1', trip_name: 'Semaine sur le Nil', start_date: '2027-04-01', end_date: '2027-04-08', num_travelers: 3, currency: 'EUR',
  total_amount: 3000, total_paid: 600, balance_due: 2400, deposit_amount: 900, payment_deadline: '2027-03-01',
  clients: { full_name: 'Anne Exemple', email: 'anne@example.com' },
  itineraries: { num_adults: 2, num_children: 1, child_ages: [7] },
}
const ENGLISH = /\b(Dear|Hello|Booking|Balance|Travellers?|adults|Pickup|Your|Thank|team|Best)\b/

describe('documents in French', () => {
  it('has the same wording as the Spanish list, blank for blank', () => {
    const list = (code: string) => JSON.parse(readFileSync(`public/locales/${code}/documents.json`, 'utf8'))
    sameShape(list('es'), list('fr'))
  })

  it('writes the invoice and the contract in French', () => {
    expect(documentText('fr').w.invoice).toBe('FACTURE')
    expect(contractLanguage('fr')).toBe('fr')
    expect(contractLanguage('de')).toBe('en')
    expect(contractWords('fr').title).toBe('Contrat de voyage')
    expect(contractWords('fr').persons(2)).toBe('2 personnes')
    expect(contractDate('2027-04-01', 'fr')).toBe('1 avril 2027')
    expect(contractPartyText(booking.itineraries, 'fr')).toBe('2 adultes, 1 enfant (7)')
    const s = { country: 'Egypt', governingLaw: 'Egyptian law', depositPercent: 20 } as never
    const all = [...Object.values(defaultContractTerms(s, 'fr')).flat(), governingLawNote(s, 'fr'), ...standardTerms('', s, 'fr').flatMap(c => [c.title, ...c.text])].join('\n')
    expect(all).not.toMatch(/\b(the|deposit|traveller|booking|Client is)\b/)
    expect(all).not.toMatch(/\{\w+\}/)
  })
})

describe('messages in French', () => {
  it('confirms a booking, tells the pickup and the day, with no English left', () => {
    const text = confirmationText(booking, 'Acme', 'fr')
    for (const phrase of ['Bonjour Anne Exemple,', 'votre réservation est confirmée', 'Solde à régler', '2 adultes, 1 enfant (7)', 'L’équipe Acme']) expect(text).toContain(phrase)
    expect(text).not.toMatch(ENGLISH)
    expect(confirmationEmail(booking, 'Acme', 'fr').subject).toBe('Réservation confirmée : BK-1 · Semaine sur le Nil')
    expect(confirmationEmail(booking, 'Acme', 'fr').html).not.toMatch(ENGLISH)

    const pickup = buildPickupMessage({ language: 'fr', clientName: 'Anne Exemple', date: '2027-04-02', dayNumber: 2, tripName: 'Nil', guide: { name: 'Ali' } })
    expect(pickup).toContain('prise en charge du vendredi 2 avril (jour 2, Nil) :')
    expect(pickup).not.toMatch(ENGLISH)

    const day = buildClientDayMessage({
      language: 'fr', date: '2027-04-02', isTomorrow: true,
      lines: [{ id: 'a', status: 'confirmed', service_date: '2027-04-02', service_time: '09:00', service_description: null, supplier_type: 'transport', pickup_location: 'Hôtel', dropoff_location: null, assigned_vehicle_plate: 'ABC 1', assigned_guide_name: null, assigned_guide_phone: null, driver_note: null }],
    })
    expect(day).toContain('Transfert')
    expect(day).toContain('Voiture : ABC 1')
  })

  it('reminds and asks for a review in French', () => {
    const r = bookingMessageWords('fr')!.reminder
    for (const kind of ['upcoming', 'due', 'overdue', 'second', 'final', 'generic'] as const) {
      expect(r.subject(kind, 'INV-1', 3)).toContain('INV-1')
      expect(r.banner(kind, 3)).toBeTruthy()
    }
    expect(r.banner('overdue', 1)).toContain('1 jour de retard')
    expect(bookingMessageWords('en')).toBeNull()
    expect(reviewLanguage('French')).toBe('fr')
    expect(reviewLanguage('fr-FR')).toBe('fr')
    expect(reviewMessage({ name: 'Anne', company: 'Acme', trip: null, url: 'https://x.test', language: 'French' }).body).toContain('Bonjour Anne,')
  })
})

describe('pages, itinerary and trip plan in French', () => {
  it('has every phrase the Spanish has', () => {
    sameShape(travellerPageWords('es'), travellerPageWords('fr'))
    sameShape(ITINERARY_ES, ITINERARY_FR)
    sameShape(SIGN_IN_ANSWERS_ES, SIGN_IN_ANSWERS_FR)
    sameShape(PLAN_ANSWER_ERRORS_ES, PLAN_ANSWER_ERRORS_FR)
  })

  it('follows a French browser, and signs in in French', () => {
    expect(browserLanguage('fr-CA,fr;q=0.9,en;q=0.8')).toBe('fr')
    expect(browserLanguage('de-DE,de;q=0.9')).toBe('en')
    expect(signInAnswer('Ask for a new code', 'fr')).toBe('Demandez un nouveau code')
    expect(codeEmail('fr', 'Acme', 'Acme', '123456').subject).toBe('Votre code de connexion Acme : 123456')
  })

  it('writes the plan and the map', () => {
    expect(planLanguage('fr')).toBe('fr')
    expect(planLanguage('it')).toBe('en')
    const w = planWords('fr')
    expect(w.night('Le Caire')).toBe('Nuit au Caire')
    expect(w.night('Louxor')).toBe('Nuit à Louxor')
    expect(planDate('2027-03-14', w)).toBe('dim. 14 mars 2027')
    expect(mapWords('fr', { days: [], pins: [] }, s => s)).toMatchObject({ Hotels: 'Hôtels', Flight: 'Vol' })
  })
})
