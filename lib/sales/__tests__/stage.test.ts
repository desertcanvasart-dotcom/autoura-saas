import { describe, it, expect } from 'vitest'
import { closedReason, sentQuotes, stageOf, valueOf, waitingSince, type BookingFacts, type CaseFacts, type QuoteFacts } from '../stage'
import { filterCards, matchesSearch, orderCards, toCard, totalOf } from '../board'
import { DEFAULT_WORKING_HOURS, latenessOf, parseWorkingHours, workingMinutes } from '../working-hours'
import { caseUpdate, parseCaseAction } from '../actions'

const TODAY = '2026-12-07'
const facts = (o: Partial<CaseFacts> = {}): CaseFacts => ({
  id: 'c1', client_id: 'p1', client_name: 'Ana', opened_at: '2026-12-07T08:00:00Z', source: 'website', assigned_to: null,
  first_reply_at: null, manual_quote_amount: null, manual_quote_currency: null, manual_quoted_at: null,
  closed_as: null, closed_at: null, lost_reason: null, lost_note: null, conversation_id: null, last_inbound_at: null,
  awaiting_reply_since: null, booking: null, itinerary: null, quotes: [], enquiry: null, brief: null, ...o,
})
const quote = (o: Partial<QuoteFacts> = {}): QuoteFacts => ({
  id: 'q1', number: 'Q-1', status: 'draft', total: 1000, currency: 'EUR', travellers: 2, created_at: '2026-12-05T00:00:00Z',
  sent_at: null, viewed_at: null, declined_at: null, decline_reason: null, ...o,
})
const booking = (o: Partial<BookingFacts> = {}): BookingFacts => ({
  id: 'b1', number: 'B-1', status: 'pending_deposit', trip_name: 'Nile', start_date: '2027-03-01', end_date: '2027-03-08',
  travellers: 2, total: 5000, currency: 'USD', cancellation_reason: null, ...o,
})
const replied = { first_reply_at: '2026-12-07T09:00:00Z' }

describe('stageOf: one row of the plan table each', () => {
  it.each([
    ['new', facts()],
    ['new', facts({ quotes: [quote()] })],
    ['in_conversation', facts(replied)],
    ['in_conversation', facts({ ...replied, quotes: [quote(), quote({ status: 'expired' })], itinerary: { id: 'i', status: 'draft', trip_name: null, start_date: null, end_date: null, travellers: null } })],
    ['quoted', facts({ quotes: [quote({ status: 'sent' })] })],
    ['quoted', facts({ quotes: [quote({ status: 'viewed' })] })],
    ['quoted', facts({ quotes: [quote({ status: 'accepted' })] })],
    ['quoted', facts({ quotes: [quote({ status: 'rejected' })] })],
    ['quoted', facts({ quotes: [quote({ status: 'expired', sent_at: '2026-11-01T00:00:00Z' })] })],
    ['quoted', facts({ manual_quoted_at: '2026-12-06T00:00:00Z', manual_quote_amount: 900, manual_quote_currency: 'EUR' })],
    ['quoted', facts({ itinerary: { id: 'i', status: 'sent', trip_name: null, start_date: null, end_date: null, travellers: null } })],
    ['waiting_deposit', facts({ booking: booking() })],
    ['confirmed', facts({ booking: booking({ status: 'confirmed' }) })],
    ['confirmed', facts({ booking: booking({ status: 'paid_full' }) })],
    ['travelling', facts({ booking: booking({ status: 'in_progress' }) })],
    ['travelling', facts({ booking: booking({ status: 'confirmed', start_date: TODAY }) })],
    ['travelling', facts({ booking: booking({ status: 'confirmed', start_date: '2026-12-01', end_date: TODAY }) })],
    ['completed', facts({ booking: booking({ status: 'completed' }) })],
    ['completed', facts({ booking: booking({ status: 'confirmed', start_date: '2026-12-01', end_date: '2026-12-06' }) })],
    ['cancelled', facts({ booking: booking({ status: 'cancelled', end_date: '2026-12-01' }) })],
    ['lost', facts({ ...replied, closed_as: 'lost' })],
    ['not_enquiry', facts({ closed_as: 'not_enquiry' })],
  ])('%s', (stage, c) => expect(stageOf(c, TODAY)).toBe(stage))

  it('someone staff added is already being talked to, until they write', () => {
    expect(stageOf(facts({ source: 'direct' }), TODAY)).toBe('in_conversation')
    expect(stageOf(facts({ source: 'direct', last_inbound_at: '2026-12-07T08:00:00Z' }), TODAY)).toBe('new')
  })
})

describe('value and waiting', () => {
  it('the booking, else the last price given; a draft is not a price', () => {
    expect(valueOf(facts({ quotes: [quote()] }))).toBe(null)
    const sent = quote({ status: 'sent', sent_at: '2026-12-05T00:00:00Z' })
    expect(valueOf(facts({ quotes: [sent] }))).toEqual({ amount: 1000, currency: 'EUR' })
    const manual = { manual_quote_amount: 800, manual_quote_currency: 'USD' }
    expect(valueOf(facts({ quotes: [sent], ...manual, manual_quoted_at: '2026-12-06T00:00:00Z' }))).toEqual({ amount: 800, currency: 'USD' })
    expect(valueOf(facts({ quotes: [sent], ...manual, manual_quoted_at: '2026-12-04T00:00:00Z' }))?.amount).toBe(1000)
    expect(valueOf(facts({ quotes: [sent], booking: booking() }))).toEqual({ amount: 5000, currency: 'USD' })
  })

  it('waits from the form, then from the first unanswered message, and never once closed', () => {
    const later = { awaiting_reply_since: '2026-12-07T10:00:00Z' }
    expect(waitingSince(facts(later), 'new')).toBe('2026-12-07T08:00:00Z')
    expect(waitingSince(facts({ ...replied, ...later }), 'in_conversation')).toBe('2026-12-07T10:00:00Z')
    expect(waitingSince(facts(replied), 'in_conversation')).toBe(null)
    expect(waitingSince(facts(later), 'lost')).toBe(null)
    expect(waitingSince(facts(later), 'completed')).toBe(null)
  })
})

describe('working hours', () => {
  const cairo = 'Africa/Cairo' // UTC+2 in December
  const at = (s: string) => new Date(s)

  it('counts only the open hours, in the company zone', () => {
    // 23:00 Cairo to 10:00 the next morning: one hour after opening at 09:00.
    expect(workingMinutes(at('2026-12-06T21:00:00Z'), at('2026-12-07T08:00:00Z'), DEFAULT_WORKING_HOURS, cairo)).toBe(60)
    expect(workingMinutes(at('2026-12-07T08:00:00Z'), at('2026-12-07T09:30:00Z'), DEFAULT_WORKING_HOURS, cairo)).toBe(90)
  })

  it('skips the days off', () => {
    const weekdays = { days: [0, 1, 2, 3, 4], start: '09:00', end: '17:00' }
    // Thursday 16:00 to Sunday 10:00: one hour each side of the weekend.
    expect(workingMinutes(at('2026-12-03T14:00:00Z'), at('2026-12-06T08:00:00Z'), weekdays, cairo)).toBe(120)
  })

  it('keeps 09:00 at 09:00 across a clock change', () => {
    // New York moved to summer time on 14 March 2027: 09:00 is 13:00 UTC, not 14:00.
    expect(workingMinutes(at('2027-03-13T23:30:00Z'), at('2027-03-14T14:00:00Z'), DEFAULT_WORKING_HOURS, 'America/New_York')).toBe(60)
  })

  it('amber at 2 hours, red at 8, and a wait of years stops counting at red', () => {
    const open = '2026-12-07T07:00:00Z' // 09:00 Cairo
    expect(latenessOf(open, at('2026-12-07T08:59:00Z'), DEFAULT_WORKING_HOURS, cairo)).toBe('ok')
    expect(latenessOf(open, at('2026-12-07T09:00:00Z'), DEFAULT_WORKING_HOURS, cairo)).toBe('amber')
    expect(latenessOf(open, at('2026-12-07T15:00:00Z'), DEFAULT_WORKING_HOURS, cairo)).toBe('red')
    expect(latenessOf('2019-01-01T00:00:00Z', at(open), DEFAULT_WORKING_HOURS, 'Not/AZone')).toBe('red')
    expect(latenessOf(null, at(open), DEFAULT_WORKING_HOURS, cairo)).toBe('ok')
  })

  it('refuses hours that cannot be used', () => {
    expect(parseWorkingHours({ days: [5, 1, 1], start: '09:00', end: '17:30' })).toEqual({ days: [1, 5], start: '09:00', end: '17:30' })
    for (const bad of [null, {}, { days: [], start: '09:00', end: '17:00' }, { days: [7], start: '09:00', end: '17:00' },
      { days: [1], start: '17:00', end: '09:00' }, { days: [1], start: '9', end: '17:00' }, { days: [1], start: '09:00', end: '24:00' }]) {
      expect(parseWorkingHours(bad)).toBe(null)
    }
  })
})

describe('cards', () => {
  const ctx = { today: TODAY, now: new Date('2026-12-07T12:00:00Z'), hours: DEFAULT_WORKING_HOURS, timeZone: 'Africa/Cairo' }
  const enquiry = { id: 'e1', tour: null, dates: { from: '2027-03-01', to: '2027-03-08' }, travellers: null, adults: 2, children: 1, page: 'https://x.org/en/nile-cruises', message: 'Hi', at: '' }

  it('shows what was asked for until there is a trip', () => {
    expect(toCard(facts({ enquiry }), ctx)).toMatchObject({ trip: 'Nile cruises', dates: '2027-03-01 → 2027-03-08', month: '2027-03', travellers: 3, enquiryId: 'e1', late: 'amber' })
    expect(toCard(facts({ enquiry, booking: booking({ trip_name: 'Luxor', start_date: '2027-04-02' }) }), ctx)).toMatchObject({ trip: 'Luxor', month: '2027-04', travellers: 2 })
    expect(toCard(facts({ brief: { id: 'f', dates: 'Spring', travellers: 4, days: null, destinations: ['Cairo', 'Siwa'], summary: null, at: '' } }), ctx))
      .toMatchObject({ trip: 'Cairo, Siwa', dates: 'Spring', month: null, travellers: 4 })
  })

  it('"Not for me" shows the words and leaves the card in Quoted; a newer quote clears it', () => {
    const no = quote({ status: 'rejected', sent_at: '2026-12-05T00:00:00Z', declined_at: '2026-12-06T00:00:00Z', decline_reason: 'Too much' })
    expect(toCard(facts({ quotes: [no] }), ctx)).toMatchObject({ stage: 'quoted', quoteMark: 'declined', declineReason: 'Too much' })
    expect(toCard(facts({ quotes: [quote({ id: 'q2', status: 'sent' }), no] }), ctx)).toMatchObject({ quoteMark: null, declineReason: null })
  })

  it('filters, puts the longest wait first, and never adds what it cannot convert', () => {
    const a = { ...toCard(facts({ id: 'a' }), ctx), reportValue: null }
    const b = { ...toCard(facts({ id: 'b', opened_at: '2026-12-01T08:00:00Z', source: 'email', assigned_to: 'm1' }), ctx), reportValue: 50 }
    const c = { ...toCard(facts({ id: 'c', ...replied, quotes: [quote({ status: 'sent', currency: 'KES' })] }), ctx), reportValue: null }
    expect(orderCards([c, a, b]).map(x => x.id)).toEqual(['b', 'a', 'c'])
    const any = { source: 'all', assignee: 'all', month: 'all' }
    expect(filterCards([a, b, c], { ...any, source: 'email' }).map(x => x.id)).toEqual(['b'])
    expect(filterCards([a, b, c], { ...any, assignee: 'none' }).map(x => x.id)).toEqual(['a', 'c'])
    expect(totalOf([a, b, c])).toMatchObject({ total: 50, unconverted: [{ id: 'c' }] })
  })
})

describe('search', () => {
  const card = { name: 'José Peña', trip: 'Nile in March', contact: ['Jose@Mail.com', '+20 100 123 4567'] } as unknown as ReturnType<typeof toCard>
  it.each(['', '  ', 'jose', 'PEÑA nile', 'jose@mail', '+20 100', '0100 123-4567', '01001234567', '4567'])('finds it by "%s"', q => expect(matchesSearch(card, q)).toBe(true))
  it.each(['maria', 'jose cairo', '999 4567'])('not by "%s"', q => expect(matchesSearch(card, q)).toBe(false))
  it('a card without contacts is still found by name', () => expect(matchesSearch({ ...card, contact: undefined }, 'pena')).toBe(true))
})

describe('actions', () => {
  it('"not an enquiry" says what it was, in its own words', () => {
    expect(parseCaseAction({ action: 'not_enquiry', kind: 'job_seeker' })).toEqual({ action: 'not_enquiry', kind: 'job_seeker' })
    expect(parseCaseAction({ action: 'not_enquiry' })).toHaveProperty('error')
    expect(parseCaseAction({ action: 'not_enquiry', kind: 'toString' })).toHaveProperty('error')
    const lost = (k: string) => `lost: ${k}`
    expect(closedReason('not_enquiry', 'other', lost)).toBe('Something else')
    expect(closedReason('lost', 'other', lost)).toBe('lost: other')
    expect(closedReason('not_enquiry', null, lost)).toBe(null)
  })

  it('reads each one and refuses the rest', () => {
    expect(parseCaseAction({ action: 'quoted', amount: '1250.505', currency: 'EUR' })).toEqual({ action: 'quoted', amount: 1250.51, currency: 'EUR' })
    expect(parseCaseAction({ action: 'lost', reason: 'too_expensive', note: ' ' })).toEqual({ action: 'lost', reason: 'too_expensive', note: null })
    expect(parseCaseAction({ assigned_to: null })).toEqual({ action: 'assign', assignedTo: null })
    for (const bad of [null, {}, { action: 'move', to: 'confirmed' }, { action: 'quoted', amount: 0, currency: 'EUR' }, { action: 'quoted', amount: 5, currency: 'XXX' },
      { action: 'lost' }, { action: 'lost', reason: 'x', note: 'n'.repeat(501) }, { assigned_to: 'Sara' }]) {
      expect(parseCaseAction(bad)).toHaveProperty('error')
    }
  })

  it('reopening clears the closing', () => {
    expect(caseUpdate({ action: 'reopen' }, 'u', new Date())).toMatchObject({ closed_as: null, closed_at: null, lost_reason: null, updated_by: 'u' })
  })
})

describe('the versions of one trip count once', () => {
  const main = (status: string, o: Partial<QuoteFacts> = {}) => quote({ id: 'm', status, sent_at: '2026-12-05T00:00:00Z', ...o })
  const without = (status: string, o: Partial<QuoteFacts> = {}) => quote({ id: 'w', total: 600, variant_of: 'm', status, sent_at: '2026-12-05T00:00:00Z', ...o })
  it.each([
    ['both open: the main quote', main('sent'), without('sent'), 'm'],
    ['without accepted', main('expired'), without('accepted'), 'w'],
    ['main accepted', main('accepted'), without('expired'), 'm'],
    ['main turned down, without still open', main('rejected'), without('sent'), 'w'],
    ['only the version was sent', main('draft', { sent_at: null }), without('sent'), 'w'],
  ])('%s', (_name, m, w, id) => {
    expect(sentQuotes([w, m]).map(q => q.id)).toEqual([id])
    expect(valueOf(facts({ quotes: [w, m] }))?.amount).toBe(id === 'm' ? 1000 : 600)
  })
  it('with several versions, still one; another trip is its own', () => {
    const third = (status: string) => ({ ...without(status), id: 'x' })
    const of = (...quotes: QuoteFacts[]) => sentQuotes(quotes).map(q => q.id)
    expect(of(third('sent'), without('sent'), main('sent'))).toEqual(['m'])
    expect(of(third('accepted'), without('expired'), main('expired'))).toEqual(['x'])
    expect(of(third('sent'), without('sent'))).toEqual(['x'])
    expect(of(third('rejected'), without('rejected'), main('rejected'))).toEqual(['m'])
    expect(of(without('sent'), main('sent'), quote({ id: 'n', status: 'sent', sent_at: '2026-12-01T00:00:00Z' }))).toEqual(['m', 'n'])
  })
})
