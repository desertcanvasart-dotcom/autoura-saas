import { describe, it, expect } from 'vitest'
import {
  toClientQuote, includedLabels, linkExpiresAt, linkIsLive, priceFingerprint, quotePageState, quotePageUrl,
  LINK_GRACE_DAYS, LINK_DEFAULT_DAYS,
} from '@/lib/quotes/quote-link'
import { parseSendParts, initialSendParts, includesPage, includesPdf, CHANNEL_DEFAULT } from '@/lib/quotes/send-parts'

// The quote web page (migration 498, docs/plans/QUOTE-WEB-PAGE-ASSESSMENT.md).

const NOW = new Date('2026-12-04T10:00:00Z')
const DAY = 24 * 60 * 60 * 1000

/** A quote row with every internal figure filled with a value that must never reach the page. */
const poisoned = () => ({
  id: 'q1', tenant_id: 't1', quote_number: 'Q-2026-0042', num_travelers: 2, tier: 'standard',
  total_cost: 1111.11, margin_percent: 33.3, season_name: 'Easter', season_percent: 15, season_premium: 222.22,
  selling_price: 3480, price_per_person: 1740, currency: 'USD', valid_until: '2026-12-31',
  internal_notes: 'SECRET supplier deal: 10% off', client_notes: 'Window seats please.',
  cost_breakdown: { accommodation: 900.5, guide: 300.25, transport: 0, entrance_fees: 120 },
  status: 'sent', pdf_url: 'https://storage.example/secret.pdf', created_by: 'u1',
  clients: { full_name: 'Sarah Jane Lee', email: 'sarah@example.com', phone: '+447700900000', nationality: 'GB' },
  itineraries: { trip_name: 'Cairo & the Nile', start_date: '2027-02-01', end_date: '2027-02-08', total_days: 8 },
})

describe('toClientQuote — the allowlist', () => {
  it('lets no cost, margin, season figure, note, supplier sum or contact detail through', () => {
    const out = JSON.stringify(toClientQuote(poisoned()))
    for (const secret of ['1111.11', '33.3', '222.22', 'Easter', 'SECRET', '900.5', '300.25', 'sarah@example.com', '+447700900000', 'GB', 'secret.pdf', 'Jane', 'Lee']) {
      expect(out).not.toContain(secret)
    }
  })

  it('keeps what the customer was quoted', () => {
    const q = toClientQuote(poisoned())
    expect(q).toMatchObject({
      quoteNumber: 'Q-2026-0042', firstName: 'Sarah', numTravelers: 2, totalPrice: 3480, pricePerPerson: 1740,
      currency: 'USD', validUntil: '2026-12-31', clientNotes: 'Window seats please.', tripName: 'Cairo & the Nile', totalDays: 8,
    })
  })

  it('names what is included, never the amounts, and skips what is not', () => {
    expect(includedLabels(poisoned().cost_breakdown)).toEqual(['Accommodation', 'Guide', 'Entrance Fees'])
    expect(includedLabels(null)).toEqual([])
  })
})

describe('the link', () => {
  it('lives until valid_until + the grace, through the whole last day', () => {
    const end = linkExpiresAt('2026-12-31', NOW)
    expect(end.toISOString()).toBe(new Date(new Date('2026-12-31T23:59:59Z').getTime() + LINK_GRACE_DAYS * DAY).toISOString())
  })

  it('an old quote sent again still opens for the grace, and a quote with no date gets the default', () => {
    expect(linkExpiresAt('2026-01-01', NOW).getTime()).toBe(NOW.getTime() + LINK_GRACE_DAYS * DAY)
    expect(linkExpiresAt(null, NOW).getTime()).toBe(NOW.getTime() + LINK_DEFAULT_DAYS * DAY)
  })

  it('stops opening when revoked or expired', () => {
    expect(linkIsLive({ revoked_at: null, expires_at: '2027-01-01T00:00:00Z' }, NOW)).toBe(true)
    expect(linkIsLive({ revoked_at: '2026-12-01T00:00:00Z', expires_at: '2027-01-01T00:00:00Z' }, NOW)).toBe(false)
    expect(linkIsLive({ revoked_at: null, expires_at: '2026-12-04T09:59:59Z' }, NOW)).toBe(false)
  })

  it('is a /q/ address on the app', () => {
    expect(quotePageUrl('https://app.example.net', 'abc')).toBe('https://app.example.net/q/abc')
  })
})

describe('what the page shows', () => {
  const row = poisoned()
  const link = { accepted_at: null, declined_at: null, price_fingerprint: priceFingerprint(row) }

  it('open while the price is the one sent and still valid', () => {
    expect(quotePageState(link, row, NOW)).toBe('open')
    expect(quotePageState(link, { ...row, status: 'viewed' }, NOW)).toBe('open')
  })

  it('updated after a re-price, or a change of travellers or validity', () => {
    expect(quotePageState(link, { ...row, selling_price: 3600 }, NOW)).toBe('updated')
    expect(quotePageState(link, { ...row, num_travelers: 3 }, NOW)).toBe('updated')
    expect(quotePageState(link, { ...row, valid_until: '2027-01-15' }, NOW)).toBe('updated')
    // Not by what does not change the price: notes, status.
    expect(quotePageState(link, { ...row, client_notes: 'x', internal_notes: 'y', status: 'viewed' }, NOW)).toBe('open')
    // The same money however it is read ("3480.00" from Postgres text).
    expect(quotePageState(link, { ...row, selling_price: '3480.00' }, NOW)).toBe('open')
  })

  it('expired after the validity date (no price, no Accept)', () => {
    expect(quotePageState(link, row, new Date('2027-01-01T00:00:01Z'))).toBe('expired')
  })

  it('remembers the customer’s answer', () => {
    expect(quotePageState({ ...link, accepted_at: '2026-12-04T09:00:00Z' }, { ...row, status: 'accepted' }, NOW)).toBe('accepted')
    expect(quotePageState({ ...link, declined_at: '2026-12-04T09:00:00Z' }, row, NOW)).toBe('declined')
  })

  it('closed when the quote was answered another way', () => {
    expect(quotePageState(link, { ...row, status: 'accepted' }, NOW)).toBe('closed')
    expect(quotePageState(link, { ...row, status: 'rejected' }, NOW)).toBe('closed')
  })
})

describe('what a send carries', () => {
  it('left out means the PDF alone, as every send did before', () => {
    expect(parseSendParts(undefined)).toBe('pdf')
    expect(parseSendParts(null)).toBe('pdf')
    expect(parseSendParts('both')).toBe('both')
    expect(parseSendParts('sms')).toBeNull()
  })

  it('the Send dialog starts on the last choice for that channel, else the channel default', () => {
    expect(CHANNEL_DEFAULT).toEqual({ email: 'both', whatsapp: 'page' })
    expect(initialSendParts('email', {})).toBe('both')
    expect(initialSendParts('whatsapp', null)).toBe('page')
    expect(initialSendParts('whatsapp', { whatsapp: 'pdf', email: 'page' })).toBe('pdf')
    expect(initialSendParts('email', { email: 'nonsense' })).toBe('both')
  })

  it('page and PDF', () => {
    expect([includesPage('page'), includesPdf('page')]).toEqual([true, false])
    expect([includesPage('pdf'), includesPdf('pdf')]).toEqual([false, true])
    expect([includesPage('both'), includesPdf('both')]).toEqual([true, true])
  })
})
