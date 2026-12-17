import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fakeDb } from './fake-inbox-db'

const h = vi.hoisted(() => ({ ai: vi.fn(), bell: vi.fn(), allowed: vi.fn() }))
vi.mock('@/lib/ai/anthropic-client', () => ({ createMessageWithRetry: h.ai, replyText: (r: { text: string }) => r.text }))
vi.mock('@/lib/notifications', () => ({ notifyTeam: h.bell }))
vi.mock('@/lib/ai-guard', () => ({ inboundAiAllowed: h.allowed }))
vi.mock('@/lib/tenant-today', () => ({ tenantToday: async () => '2026-12-17' }))

import { buildExtrasPrompt, readExtrasAnswer, type KnownLine } from '@/lib/extras-chat/read'
import { closestTo, offerMessage } from '@/lib/extras-chat/offer'
import { chatRef } from '@/lib/extras-chat/chat-ref'
import { noticeExtrasOnWhatsApp, noticeExtrasByEmail } from '@/lib/extras-chat/notice'
import { attentionKey, buildChatExtraItems } from '@/lib/dashboard/attention'

const answer = (...items: unknown[]) => JSON.stringify({ items })
const known: KnownLine[] = [
  { kind: 'offer', id: 'e1', title: 'Balloon ride' },
  { kind: 'listed', id: 'e2', title: 'Felucca sunset' },
  { kind: 'noticed', id: 's1', title: 'Abu Simbel by air', agreed: false },
]

describe('reading the answer', () => {
  const read = (raw: string, message = 'Yes please, the balloon!') => readExtrasAnswer(raw, { known, message })
  it('keeps the customer\'s own words', () => {
    expect(read(answer({ title: 'Nubian dinner', agreed: false, known: null, words: 'yes please' })))
      .toEqual([{ kind: 'new', title: 'Nubian dinner', agreed: false, words: 'yes please' }])
  })
  it('shows the message itself when the quote is not in it', () => {
    expect(read(answer({ title: 'Nubian dinner', agreed: true, words: 'I will pay 500' }))[0].words).toBe('Yes please, the balloon!')
  })
  it('matches a yes to the offer it answers, by number or by name', () => {
    const want = [expect.objectContaining({ kind: 'yes', line: known[0] })]
    expect(read(answer({ title: 'Hot air balloon', agreed: true, known: 1, words: '' }))).toEqual(want)
    expect(read(answer({ title: 'balloon  RIDE', agreed: true, known: null, words: '' }))).toEqual(want)
  })
  it('ignores what is already on the booking, and repeats', () => {
    expect(read(answer({ title: 'Felucca', agreed: true, known: 2 }))).toEqual([])
    expect(read(answer({ title: 'Balloon', agreed: false, known: 1 }))).toEqual([])
    expect(read(answer({ title: 'Dinner', agreed: false }, { title: 'dinner', agreed: true }))).toHaveLength(1)
  })
  it('believes nothing that is not the answer asked for', () => {
    for (const raw of ['', 'Sure!', '[]', '{"items":"x"}', answer(null, { title: '' }, { title: 5 })]) expect(read(raw)).toEqual([])
  })
  it('tells the model what the trip already has', () => {
    const { user } = buildExtrasPrompt({ tripName: 'Nile', included: ['Karnak'], known, transcript: 'Agency: hi', message: 'ok' })
    expect(user).toContain('- Karnak')
    expect(user).toContain('1. Balloon ride (offered')
  })
})

describe('the offer and the catalogue', () => {
  it('writes the total, and how it is made up', () => {
    expect(offerMessage({ title: 'a balloon ride', quantity: 2, unitPrice: 60, currency: 'USD', customerName: 'Ana Ruiz' }))
      .toBe('Hi Ana, we can add a balloon ride to your trip for $120 (2 × $60). Shall we arrange it for you?')
    expect(offerMessage({ title: 'a guide', quantity: 1, unitPrice: 50, currency: 'USD', customerName: '+2010' })).toMatch(/^We can add a guide/)
  })
  it('puts the nearest rows first and none for a bare yes', () => {
    const rows = [{ title: 'Airport fast-track' }, { title: 'Hot air balloon Luxor' }, { title: 'Balloons' }]
    expect(closestTo(rows, 'can we add the balloon in Luxor?').map(r => r.title)).toEqual(['Hot air balloon Luxor', 'Balloons'])
    expect(closestTo(rows, 'yes')).toEqual([])
  })
  it('takes a chat reference only when it is one', () => {
    expect(chatRef({ channel: 'sms' })).toBeNull()
    expect(chatRef(null)).toBeNull()
    expect(chatRef({ channel: 'email', words: ' ok ' })).toEqual({ channel: 'email', conversation_id: null, words: 'ok' })
  })
})

const KEY = {}
const base = (booking: Record<string, unknown> = {}) => ({
  whatsapp_conversations: [{ id: 'c1', tenant_id: 't1', client_id: 'k1', client_name: 'Ana', phone_number: '+1' }],
  whatsapp_messages: [{ tenant_id: 't1', conversation_id: 'c1', message_sid: 'o1', direction: 'outbound', message_body: 'A balloon ride is 60 euros. Shall we add it?', sent_at: '2026-12-16' }],
  bookings: [{ id: 'b1', tenant_id: 't1', client_id: 'k1', booking_number: 'BK-1', trip_name: 'Nile', status: 'confirmed', start_date: '2027-01-01', end_date: '2027-01-08', itinerary_id: null, ...booking }],
  booking_extras: [] as Record<string, unknown>[], booking_extra_suggestions: [] as Record<string, unknown>[],
})
const wa = { tenantId: 't1', conversationId: 'c1', messageSid: 'in1', text: 'Yes please!' }

describe('noticing', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    h.allowed.mockResolvedValue(true)
    h.ai.mockResolvedValue({ text: answer({ title: 'Balloon ride', agreed: true, known: null, words: 'Yes please' }) })
  })
  it('saves a yes nobody added and rings the bell; the booking is untouched', async () => {
    const db = fakeDb(base(), KEY)
    await noticeExtrasOnWhatsApp(db, wa)
    expect(db.tables.booking_extra_suggestions).toEqual([expect.objectContaining({ booking_id: 'b1', title: 'Balloon ride', agreed: true, words: 'Yes please', extra_id: null })])
    expect(db.tables.booking_extras).toHaveLength(0)
    expect(h.bell).toHaveBeenCalledTimes(1)
    expect(h.ai.mock.calls[0][0].messages[0].content).toContain('Agency: A balloon ride is 60 euros')
  })
  it('points a yes at the offer already on the booking', async () => {
    const t = base(); t.booking_extras = [{ id: 'e1', tenant_id: 't1', booking_id: 'b1', title: 'Balloon ride', status: 'offered' }]
    const db = fakeDb(t, KEY)
    await noticeExtrasOnWhatsApp(db, wa)
    expect(db.tables.booking_extra_suggestions[0]).toMatchObject({ extra_id: 'e1', agreed: true })
  })
  it('turns an earlier request into a yes instead of adding a second', async () => {
    const t = base(); t.booking_extra_suggestions = [{ id: 's1', tenant_id: 't1', booking_id: 'b1', title: 'Balloon ride', status: 'open', agreed: false, extra_id: null }]
    const db = fakeDb(t, KEY)
    await noticeExtrasOnWhatsApp(db, wa)
    expect(db.tables.booking_extra_suggestions).toEqual([expect.objectContaining({ id: 's1', agreed: true })])
  })
  it('spends nothing on a customer with no trip ahead, or over the limit', async () => {
    for (const b of [{ status: 'cancelled' }, { end_date: '2026-12-01' }, { tenant_id: 't2' }, { client_id: 'k2' }]) {
      await noticeExtrasOnWhatsApp(fakeDb(base(b), KEY), wa)
    }
    h.allowed.mockResolvedValue(false)
    await noticeExtrasOnWhatsApp(fakeDb(base(), KEY), wa)
    expect(h.ai).not.toHaveBeenCalled()
  })
  it('asks quietly: a request is saved without a bell', async () => {
    h.ai.mockResolvedValue({ text: answer({ title: 'Balloon ride', agreed: false, words: 'Yes please' }) })
    const db = fakeDb(base(), KEY)
    await noticeExtrasOnWhatsApp(db, wa)
    expect(db.tables.booking_extra_suggestions).toHaveLength(1)
    expect(h.bell).not.toHaveBeenCalled()
  })
  it('never throws into the message that was just stored', async () => {
    h.ai.mockRejectedValue(new Error('down'))
    await expect(noticeExtrasOnWhatsApp(fakeDb(base(), KEY), wa)).resolves.toBeUndefined()
  })
  it('reads a new email, not an old one or one from a machine', async () => {
    const mail = (o: Record<string, unknown>) => ({ ...base(),
      unified_conversations: [{ id: 'u1', tenant_id: 't1', client_id: 'k1', contact_name: 'Ana', contact_email: 'ana@x.com' }],
      email_messages: [{ gmail_message_id: 'g1', tenant_id: 't1', unified_conversation_id: 'u1', direction: 'inbound', from_email: 'ana@x.com', subject: 'Trip', body_text: 'Yes please', snippet: '', sent_at: new Date().toISOString(), ...o }] })
    const o = { tenantId: 't1', conversationId: 'u1' }
    await noticeExtrasByEmail(fakeDb(mail({ sent_at: '2026-01-01T00:00:00Z' }), KEY), o)
    await noticeExtrasByEmail(fakeDb(mail({ direction: 'outbound' }), KEY), o)
    await noticeExtrasByEmail(fakeDb(mail({ from_email: 'noreply@x.com' }), KEY), o)
    expect(h.ai).not.toHaveBeenCalled()
    const db = fakeDb(mail({}), KEY)
    await noticeExtrasByEmail(db, o)
    expect(db.tables.booking_extra_suggestions[0]).toMatchObject({ channel: 'email', source_message_id: 'g1' })
  })
})

describe('on the dashboard', () => {
  it('lists each one apart, a yes as urgent, none for a cancelled trip', () => {
    const items = buildChatExtraItems(
      [{ id: 's1', booking_id: 'b1', title: 'A', agreed: true }, { id: 's2', booking_id: 'b1', title: 'B', agreed: false }, { id: 's3', booking_id: 'b2', title: 'C', agreed: true }],
      [{ id: 'b1', client_id: 'k1' }, { id: 'b2', status: 'cancelled' }], new Map([['k1', 'Ana']]))
    expect(items.map(i => i.severity)).toEqual(['urgent', 'soon'])
    expect(new Set(items.map(attentionKey)).size).toBe(2)
    expect(items[0].clientName).toBe('Ana')
  })
})
