// What a Japanese-speaking traveller receives: every fixed phrase that exists
// in Spanish exists in Japanese, with the same blanks, and no English is left.

import { readFileSync } from 'node:fs'
import { jsPDF } from 'jspdf'
import { describe, expect, it } from 'vitest'
import '@/lib/customer-language/document-language-server'
import { confirmationEmail, confirmationText } from '@/lib/bookings/confirmation-message'
import { buildClientDayMessage } from '@/lib/bookings/client-day-message'
import { buildPickupMessage } from '@/lib/notify/pickup-message'
import { defaultContractTerms, governingLawNote, standardTerms } from '@/lib/contract-terms'
import { bookingMessageWords } from '@/lib/customer-language/booking-message-words'
import { contractDate, contractLanguage, contractPartyText, contractWords } from '@/lib/customer-language/contract-words'
import { documentText } from '@/lib/customer-language/document-words'
import { ITINERARY_ES, ITINERARY_JA, itineraryWords, mapWords } from '@/lib/customer-language/itinerary-words'
import {
  SIGN_IN_ANSWERS_ES, SIGN_IN_ANSWERS_JA, browserLanguage, codeEmail, signInAnswer, signInWords, travellerPageWords,
} from '@/lib/customer-language/traveller-page-words'
import { PLAN_ANSWER_ERRORS_ES, PLAN_ANSWER_ERRORS_JA, planAnswerWords, planDate, planLanguage, planWords } from '@/lib/customer-language/trip-plan-words'
import { sayer } from '@/lib/itineraries/wording'
import { applyDocumentFont, needsUnicodeFont, ownWords } from '@/lib/pdf/jspdf-font'
import { breakablePieces, lineUnits, wrapWide } from '@/lib/pdf/line-units'
import { makeSnapshot, planWhatsAppText } from '@/lib/trip-plans/send'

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
  booking_number: 'BK-1', trip_name: 'ナイル川の旅', start_date: '2027-04-01', end_date: '2027-04-08', num_travelers: 3, currency: 'JPY',
  total_amount: 300000, total_paid: 60000, balance_due: 240000, deposit_amount: 90000, payment_deadline: '2027-03-01',
  clients: { full_name: 'Example Hanako', email: 'hanako@example.com' },
  itineraries: { num_adults: 2, num_children: 1, child_ages: [7] },
}
const ENGLISH = /\b(Dear|Hello|Booking|Balance|Travellers?|adults|Pickup|Your|Thank|team|Best)\b/

describe('documents in Japanese', () => {
  it('has the same wording as the Spanish list, blank for blank', () => {
    const list = (code: string) => JSON.parse(readFileSync(`public/locales/${code}/documents.json`, 'utf8'))
    sameShape(list('es'), list('ja'))
  })

  it('writes the invoice and the contract in Japanese', () => {
    expect(documentText('ja').w.invoice).toBe('請求書')
    expect(contractLanguage('ja')).toBe('ja')
    expect(contractWords('ja').title).toBe('旅行契約書')
    expect(contractWords('ja').persons(2)).toBe('2名')
    expect(contractDate('2027-04-01', 'ja')).toBe('2027年4月1日')
    expect(contractPartyText(booking.itineraries, 'ja')).toBe('大人2名、お子様1名 (7歳)')
    const s = { operatingCountry: 'Egypt', governingLaw: 'Egyptian law', depositPercent: 20 }
    const all = [...Object.values(defaultContractTerms(s, 'ja')).flat(), governingLawNote(s, 'ja'), ...standardTerms('', s, 'ja').flatMap(c => [c.title, ...c.text])].join('\n')
    expect(all).toContain('エジプト')
    expect(all.replace(/WhatsApp/g, '')).not.toMatch(/[A-Za-z]{2,}|\{\w+\}/)
  })

  it('takes the Japanese typeface even when the facts are all in Latin letters', () => {
    expect(needsUnicodeFont({ name: 'Smith' }, ownWords('ja'))).toBe(true)
    expect(needsUnicodeFont({ name: 'Smith' }, ownWords('fr'))).toBe(false)
  })

  it('breaks lines without spaces, never before a closing mark', () => {
    expect(lineUnits('ご予約（BK 1）は、OKです。')).toEqual(['ご', '予', '約', '（BK', ' ', '1）', 'は、', 'OK', 'で', 'す。'])
    // react-pdf: an empty piece is a break with no hyphen; English words are left whole.
    expect(breakablePieces('旅行（')).toEqual(['旅', '', '行', '', '（'])
    expect(breakablePieces('を、')).toEqual(['を、', ''])
    expect(breakablePieces('Cairo')).toEqual(['Cairo'])
    const text = '残金は、ご旅行の開始前までにお支払いください。'
    for (let width = 3; width < 24; width++) {
      const lines = wrapWide(text, width, s => s.length)
      expect(lines.join('')).toBe(text)
      for (const l of lines) { expect(l.length).toBeLessThanOrEqual(width); expect(l).not.toMatch(/^[、。]/) }
    }
    const font = { family: 'NotoSansJP', files: (['Regular', 'Bold'] as const).map(w => ({ name: `NotoSansJP-${w}.ttf`, weight: w === 'Bold' ? 'bold' as const : 'normal' as const, base64: readFileSync(`assets/fonts/NotoSansJP-${w}.ttf`).toString('base64') })) }
    const doc = new jsPDF()
    applyDocumentFont(doc, font)
    const lines = doc.splitTextToSize(text.repeat(5), 100) as string[]
    expect(lines.length).toBeGreaterThan(1)
    for (const l of lines) expect(doc.getTextWidth(l)).toBeLessThanOrEqual(100)
  })
})

describe('messages in Japanese', () => {
  it('confirms a booking, tells the pickup and the day, by the whole name', () => {
    const text = confirmationText(booking, 'Acme', 'ja')
    for (const phrase of ['Example Hanako 様', 'ご予約が確定いたしました', '残金：', '大人2名、お子様1名 (7歳)', 'Acme スタッフ一同']) expect(text).toContain(phrase)
    expect(text).not.toMatch(ENGLISH)
    expect(confirmationEmail(booking, 'Acme', 'ja').html).not.toMatch(ENGLISH)

    const pickup = buildPickupMessage({ language: 'ja', clientName: 'Example Hanako', date: '2027-04-02', dayNumber: 2, tripName: 'ナイル川の旅', guide: { name: 'Ali' } })
    expect(pickup).toContain('Example Hanako 様')
    expect(pickup).toContain('4月2日金曜日（ナイル川の旅・2日目）のお迎え')
    expect(pickup).toContain('ガイド：Ali')
    expect(pickup).not.toMatch(ENGLISH)

    const day = buildClientDayMessage({
      language: 'ja', date: '2027-04-02', isTomorrow: true, clientName: null,
      lines: [{ id: 'a', status: 'confirmed', service_date: '2027-04-02', service_time: '09:00', service_description: null, supplier_type: 'transport', pickup_location: 'ホテル', dropoff_location: null, assigned_vehicle_plate: 'ABC 1', assigned_guide_name: null, assigned_guide_phone: null, driver_note: null }],
    })
    expect(day.startsWith('お客様\n')).toBe(true)
    expect(day).toContain('09:00 · 送迎')
    expect(day).toContain('お車：ABC 1')
  })

  it('reminds in Japanese, and never says お客様 様', () => {
    const w = bookingMessageWords('ja')!
    for (const kind of ['upcoming', 'due', 'overdue', 'second', 'final', 'generic'] as const) {
      expect(w.reminder.subject(kind, 'INV-1', 3)).toContain('INV-1')
      expect(w.reminder.banner(kind, 3)).toBeTruthy()
    }
    expect(w.reminder.banner('overdue', 1)).toContain('1日過ぎて')
    expect(w.status.dear(w.status.valuedClient)).toBe('お客様')
    expect(documentText('ja').w).not.toHaveProperty('valuedCustomer', 'お客様')
  })
})

describe('pages, itinerary and trip plan in Japanese', () => {
  it('has every phrase the Spanish has', () => {
    sameShape(travellerPageWords('es'), travellerPageWords('ja'))
    sameShape(signInWords('es'), signInWords('ja'))
    sameShape(planAnswerWords('es'), planAnswerWords('ja'))
    sameShape(ITINERARY_ES, ITINERARY_JA)
    sameShape(SIGN_IN_ANSWERS_ES, SIGN_IN_ANSWERS_JA)
    sameShape(PLAN_ANSWER_ERRORS_ES, PLAN_ANSWER_ERRORS_JA)
  })

  it('follows a Japanese browser, and signs in in Japanese', () => {
    expect(browserLanguage('ja,en-US;q=0.9,en;q=0.8')).toBe('ja')
    expect(signInAnswer('Ask for a new code', 'ja')).toBe('新しいコードをお求めください')
    expect(codeEmail('ja', 'Acme', 'Acme', '123456').subject).toBe('Acme ログインコード：123456')
  })

  it('writes the itinerary, the plan and the map', () => {
    const s = sayer({ language: 'ja', locale: 'ja-JP', words: itineraryWords('ja'), texts: { Cairo: 'カイロ' } })
    expect(s.party('2 adults, 1 child (7)')).toBe('大人2名、お子様1名 (7歳)')
    expect(s.road('About 3h30 by road from Cairo')).toBe('カイロから車で約3時間30分')
    expect(s.party('1 adult, 2 children (under 1, 4)')).toBe('大人1名、お子様2名 (1歳未満、4歳)')
    expect(s.title('Day 2', 2)).toBe('2日目')
    expect(planLanguage('ja')).toBe('ja')
    expect(planDate('2027-03-14', planWords('ja'))).toBe('2027年3月14日（日）')
    expect(mapWords('ja', { days: [], pins: [] }, x => x)).toMatchObject({ Hotels: 'ホテル', Flight: 'フライト' })
    const day = (city: string) => ({ title: '', city, overnight: '', travel: '', description: '', sights: [], meals: { breakfast: false, lunch: false, dinner: false } })
    const snapshot = makeSnapshot({
      name: '', start_date: '2027-03-14', adults: 2, child_ages: [7], days: [day('カイロ'), day('ルクソール')], client_name: 'Example Hanako',
    }, null, 'ja')
    expect(snapshot).toMatchObject({ firstName: 'Example Hanako', name: 'カイロ、ルクソール、2日間', party: '大人2名、お子様1名' })
    const text = planWhatsAppText({ snapshot, company: 'Acme', pageUrl: 'https://x.test/p/1', pdf: true })
    expect(text).toContain('2027年3月14日（日）～2027年3月15日（月）')
    expect(text).not.toMatch(ENGLISH)
  })
})
