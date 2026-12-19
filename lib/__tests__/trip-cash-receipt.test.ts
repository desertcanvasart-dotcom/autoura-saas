import { describe, it, expect, vi, beforeEach } from 'vitest'
import fs from 'fs'
import { cashForSender, inWindow, parseReading, paymentFrom, phoneTail, samePhone, type CashOnTrip } from '@/lib/trip-cash-receipt'

// docs/plans/TRIP-CASH.md, stage C (choices of 2026-12-19): a receipt photo
// sent on WhatsApp by someone carrying cash becomes a waiting payment.

const reply = vi.hoisted(() => ({ text: '' }))
vi.mock('@/lib/ai/anthropic-client', () => ({
  createMessageWithRetry: vi.fn(async () => ({ content: [{ type: 'text', text: reply.text }] })),
  replyText: (r: { content: Array<{ text: string }> }) => r.content[0].text,
}))
vi.mock('@/lib/whatsapp/transcribe', () => ({ fetchMessageAudio: vi.fn(async () => new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])) }))
const added = vi.hoisted(() => ({ calls: [] as unknown[] }))
vi.mock('@/lib/trip-cash-server', () => ({
  floatOf: vi.fn(async (_db: unknown, _t: string, id: string) => ({ id, booking_id: 'b1', holder_name: 'Omar Demo', currency: id === 'f2' ? 'USD' : 'EGP', settled_at: null })),
  bookingOf: vi.fn(async () => ({ id: 'b1' })),
  addSpend: vi.fn(async (...args: unknown[]) => { added.calls.push(args); return { ok: true, row: { id: 's1' } } }),
}))

const TODAY = '2027-01-12'
const cash = (o: Partial<CashOnTrip> = {}): CashOnTrip => ({ floatId: 'f1', bookingId: 'b1', holderName: 'Omar Demo', currency: 'EGP', start: '2027-01-10', end: '2027-01-17', settled: false, phone: '0100 123 4567', ...o })

describe('whose number it is', () => {
  it('the same number however it was typed', () => {
    expect(phoneTail('+20 100 123 4567')).toBe('1001234567')
    expect(samePhone('0100 123 4567', '+201001234567')).toBe(true)
    expect(samePhone('00201001234567', '+201001234567')).toBe(true)
    expect(samePhone('0100 123 4568', '+201001234567')).toBe(false)
    expect(samePhone(null, '+201001234567')).toBe(false)
    expect(samePhone('123', '123')).toBe(false)
  })

  it('from the day before the trip to 3 days after it', () => {
    expect(inWindow('2027-01-10', '2027-01-17', '2027-01-09')).toBe(true)
    expect(inWindow('2027-01-10', '2027-01-17', '2027-01-08')).toBe(false)
    expect(inWindow('2027-01-10', '2027-01-17', '2027-01-20')).toBe(true)
    expect(inWindow('2027-01-10', '2027-01-17', '2027-01-21')).toBe(false)
  })

  it('one trip only, one person only, open cash only', () => {
    const s = '+201001234567'
    expect(cashForSender([cash(), cash({ floatId: 'f2', currency: 'USD' })], s, TODAY)?.map(c => c.floatId)).toEqual(['f1', 'f2'])
    expect(cashForSender([cash(), cash({ floatId: 'f3', bookingId: 'b2' })], s, TODAY)).toBeNull()
    expect(cashForSender([cash(), cash({ floatId: 'f3', holderName: 'Someone Else' })], s, TODAY)).toBeNull()
    expect(cashForSender([cash({ settled: true })], s, TODAY)).toBeNull()
    expect(cashForSender([cash({ start: '2027-02-01', end: '2027-02-05' })], s, TODAY)).toBeNull()
    // A trip that ended weeks ago does not make a running one ambiguous.
    expect(cashForSender([cash(), cash({ floatId: 'f3', bookingId: 'b0', start: '2026-11-01', end: '2026-11-05' })], s, TODAY)?.length).toBe(1)
  })
})

describe('what the reading becomes', () => {
  it('reads the JSON even with words around it; bad answers are nothing', () => {
    expect(parseReading('Here: {"receipt": true, "total": 450, "currency": "egp", "date": "2027-01-11", "what": "Lunch"}')).toEqual({ receipt: true, total: 450, currency: 'EGP', date: '2027-01-11', what: 'Lunch' })
    expect(parseReading('{"receipt": true, "total": "1,250.50 LE", "currency": null, "date": "11/01/2027", "what": ""}')).toMatchObject({ total: 1250.5, currency: null, date: null })
    expect(parseReading('not json')).toBeNull()
  })

  const r = (o: Record<string, unknown>) => ({ receipt: true, total: 450, currency: 'EGP', date: '2027-01-11', what: 'Lunch for 5', ...o }) as never
  it('a receipt with a clear total in a currency they carry', () => {
    expect(paymentFrom(r({}), [cash()], TODAY)).toEqual({ floatId: 'f1', currency: 'EGP', amount: 450, spentOn: '2027-01-11', description: 'Lunch for 5' })
  })
  it('nothing when it is not a receipt, the total is unclear, or the currency is not theirs', () => {
    expect(paymentFrom(r({ receipt: false }), [cash()], TODAY)).toEqual({ skip: 'not a receipt' })
    expect(paymentFrom(r({ total: null }), [cash()], TODAY)).toEqual({ skip: 'no clear total' })
    expect(paymentFrom(r({ currency: 'EUR' }), [cash()], TODAY)).toEqual({ skip: 'they carry no EUR' })
    expect(paymentFrom(null, [cash()], TODAY)).toEqual({ skip: 'not a receipt' })
  })
  it('no currency shown: their only one, else nothing', () => {
    expect(paymentFrom(r({ currency: null }), [cash()], TODAY)).toMatchObject({ floatId: 'f1' })
    expect(paymentFrom(r({ currency: null }), [cash(), cash({ floatId: 'f2', currency: 'USD' })], TODAY)).toEqual({ skip: 'no currency shown' })
  })
  it('the receipt\'s day when it fits the trip, today otherwise', () => {
    expect(paymentFrom(r({ date: '2026-03-01' }), [cash()], TODAY)).toMatchObject({ spentOn: TODAY })
    expect(paymentFrom(r({ date: '2027-01-14' }), [cash()], TODAY)).toMatchObject({ spentOn: TODAY })
  })
})

describe('a photo arrives', () => {
  beforeEach(() => { added.calls = [] })
  const row = { id: 'm1', tenant_id: 't1', message_sid: 'SM1', direction: 'inbound', media_type: 'image/jpeg', media_url: null, media_storage_path: 't1/x.jpg', metadata: null }
  function db(floats: unknown[], seen: unknown = null) {
    const q: Record<string, unknown> = {}
    for (const m of ['select', 'eq', 'is', 'not', 'neq', 'limit']) q[m] = () => q
    q.maybeSingle = async () => ({ data: seen, error: null })
    q.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: floats, error: null }).then(ok)
    return { from: () => q } as never
  }
  const floats = [{ id: 'f1', booking_id: 'b1', holder_name: 'Omar Demo', holder_phone: '0100 123 4567', currency: 'EGP', settled_at: null, bookings: { start_date: '2027-01-10', end_date: '2027-01-17' } }]

  it('from someone carrying cash: read, and saved as a waiting payment with the photo', async () => {
    const { readCashReceiptPhoto } = await import('@/lib/trip-cash-receipt-server')
    reply.text = '{"receipt": true, "total": 800, "currency": "EGP", "date": "2027-01-12", "what": "Lunch at Sofra, 5 people"}'
    expect(await readCashReceiptPhoto(db(floats), row as never, '+201001234567', TODAY)).toEqual({ made: true, spendId: 's1' })
    const [, , , , input, by] = added.calls[0] as [unknown, unknown, unknown, unknown, { amount: number; file: File; description: string }, unknown]
    expect(input).toMatchObject({ amount: 800, description: 'Lunch at Sofra, 5 people', serviceId: null })
    expect(input.file.type).toBe('image/jpeg')
    expect(by).toEqual({ via: 'whatsapp', messageId: 'm1' })
  })

  it('from anyone else, or read already: no AI call, nothing saved', async () => {
    const { readCashReceiptPhoto } = await import('@/lib/trip-cash-receipt-server')
    const ai = (await import('@/lib/ai/anthropic-client')).createMessageWithRetry as unknown as { mock: { calls: unknown[] } }
    const before = ai.mock.calls.length
    expect(await readCashReceiptPhoto(db(floats), row as never, '+447700900000', TODAY)).toMatchObject({ made: false })
    expect(await readCashReceiptPhoto(db(floats, { id: 's0' }), row as never, '+201001234567', TODAY)).toEqual({ made: false, why: 'already read' })
    expect(await readCashReceiptPhoto(db(floats), { ...row, media_type: 'audio/ogg' } as never, '+201001234567', TODAY)).toMatchObject({ made: false })
    expect(ai.mock.calls.length).toBe(before)
    expect(added.calls).toEqual([])
  })

  it('a photo that is not a receipt: nothing saved', async () => {
    const { readCashReceiptPhoto } = await import('@/lib/trip-cash-receipt-server')
    reply.text = '{"receipt": false, "total": null, "currency": null, "date": null, "what": ""}'
    expect(await readCashReceiptPhoto(db(floats), row as never, '+201001234567', TODAY)).toEqual({ made: false, why: 'not a receipt' })
    expect(added.calls).toEqual([])
  })
})

describe('wiring', () => {
  it('the webhook reads image messages after replying, and never sends anything for it', () => {
    const src = fs.readFileSync('app/api/whatsapp/webhook/route.ts', 'utf8')
    const step = src.slice(src.indexOf('STEP 7: A receipt photo'))
    expect(step).toContain("(mediaType || '').startsWith('image/')")
    expect(step).toContain('after(async () =>')
    expect(step.slice(0, step.indexOf('\n}\n'))).not.toMatch(/sendWhatsApp|sendMessage/)
  })
  it('migration 547: the new source, and one payment per message', () => {
    const sql = fs.readFileSync('supabase/migrations/547_trip_cash_whatsapp_receipts.sql', 'utf8')
    expect(sql).toContain("CHECK (entered_via IN ('office', 'holder', 'whatsapp'))")
    expect(sql).toContain('ON public.trip_cash_spends (whatsapp_message_id) WHERE whatsapp_message_id IS NOT NULL')
  })
})
