import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'
import { fakeDb } from './fake-inbox-db'

const h = vi.hoisted(() => ({ db: null as unknown, role: 'member' }))
vi.mock('@/lib/supabase-server', () => ({ requireAuth: async () => ({ error: null, status: 200, tenant_id: 't1', role: h.role, user: { id: 'u1' } }) }))
vi.mock('@/lib/booking-extras-db', () => ({ extrasAdmin: () => h.db }))
vi.mock('@/lib/tenant-today', () => ({ tenantToday: async () => '2026-12-17' }))

import { GET, POST } from '@/app/api/bookings/[id]/extras/route'
import { PATCH } from '@/app/api/bookings/[id]/extras/suggestions/[sid]/route'
import { GET as FOR_CHAT } from '@/app/api/bookings/for-chat/route'

const C1 = '11111111-1111-4111-8111-111111111111'
const tables = () => ({
  bookings: [{ id: 'b1', tenant_id: 't1', client_id: 'k1', currency: 'EUR', total_amount: 1000, status: 'confirmed', start_date: '2027-01-01', end_date: '2027-01-08' },
    { id: 'b9', tenant_id: 't2', client_id: 'k1', currency: 'EUR', status: 'confirmed', start_date: '2027-01-01', end_date: '2027-01-08' }],
  booking_extras: [{ id: 'e1', tenant_id: 't1', booking_id: 'b1', title: 'Balloon', status: 'offered', unit_price: 60, currency: 'EUR', quantity: 1 }],
  booking_extra_suggestions: [
    { id: 's1', tenant_id: 't1', booking_id: 'b1', title: 'Dinner', status: 'open', agreed: true, extra_id: null, channel: 'whatsapp', conversation_id: 'c1', words: 'yes' },
    { id: 's2', tenant_id: 't1', booking_id: 'b1', title: 'Balloon', status: 'open', agreed: true, extra_id: 'e1', channel: 'whatsapp', conversation_id: 'c1', words: 'ok balloon' },
  ],
  whatsapp_conversations: [{ id: C1, tenant_id: 't1', client_id: 'k1', phone_number: '+1' }],
})
let db: ReturnType<typeof fakeDb>
const req = (method: string, body?: unknown, url = 'http://x/') => new NextRequest(url, { method, body: body ? JSON.stringify(body) : undefined })
const at = { params: Promise.resolve({ id: 'b1' }) }
const on = (sid: string) => ({ params: Promise.resolve({ id: 'b1', sid }) })
const dinner = { title: 'Dinner', unit_price: 40, suggestion_id: 's1', customer_agreed: true, from_chat: { channel: 'whatsapp', conversation_id: 'c1', words: 'yes' } }

beforeEach(() => { db = fakeDb(tables()); h.db = db; h.role = 'member'; vi.spyOn(console, 'error').mockImplementation(() => {}) })

describe('adding one from a chat', () => {
  it('is accepted, not sold, and keeps where it came from', async () => {
    expect((await POST(req('POST', dinner), at)).status).toBe(200)
    expect(db.tables.booking_extras[1]).toMatchObject({ status: 'accepted', requested_via: 'chat', from_chat: { words: 'yes' } })
    expect(db.tables.bookings[0].total_amount).toBe(1000)
    expect(db.tables.booking_extra_suggestions[0]).toMatchObject({ status: 'added', resolved_by: 'u1' })
  })
  it('cannot put the same yes on the booking twice', async () => {
    await POST(req('POST', dinner), at)
    expect((await POST(req('POST', dinner), at)).status).toBe(409)
    expect(db.tables.booking_extras).toHaveLength(2)
  })
  it('stays a request without a price, and an offer without a yes', async () => {
    await POST(req('POST', { title: 'A', customer_agreed: true }), at)
    await POST(req('POST', { title: 'B', unit_price: 5 }), at)
    expect(db.tables.booking_extras.slice(1).map(e => [e.status, e.requested_via])).toEqual([['requested', 'operator'], ['offered', 'operator']])
  })
})

describe('a suggestion', () => {
  it('shows on the booking until the offer it answers is settled', async () => {
    expect((await (await GET(req('GET'), at)).json()).suggestions).toHaveLength(2)
    db.tables.booking_extras[0].status = 'confirmed'
    expect((await (await GET(req('GET'), at)).json()).suggestions.map((s: { id: string }) => s.id)).toEqual(['s1'])
  })
  it('marks the offer accepted', async () => {
    expect((await PATCH(req('PATCH', { action: 'accept' }), on('s2'))).status).toBe(200)
    expect(db.tables.booking_extras[0]).toMatchObject({ status: 'accepted', from_chat: { words: 'ok balloon' } })
    expect((await PATCH(req('PATCH', { action: 'accept' }), on('s2'))).status).toBe(409)
  })
  it('never un-sells one that was sold meanwhile', async () => {
    db.tables.booking_extras[0].status = 'confirmed'
    expect((await PATCH(req('PATCH', { action: 'accept' }), on('s2'))).status).toBe(409)
    expect(db.tables.booking_extras[0].status).toBe('confirmed')
  })
  it('can be dismissed; a new one cannot be accepted without adding it; a viewer does neither', async () => {
    expect((await PATCH(req('PATCH', { action: 'accept' }), on('s1'))).status).toBe(400)
    expect((await PATCH(req('PATCH', { action: 'dismiss' }), on('s1'))).status).toBe(200)
    expect(db.tables.booking_extra_suggestions[0].status).toBe('dismissed')
    h.role = 'viewer'
    expect((await PATCH(req('PATCH', { action: 'dismiss' }), on('s2'))).status).toBe(403)
  })
})

describe('the trip beside a chat', () => {
  const ask = async (q: string) => (await (await FOR_CHAT(req('GET', undefined, `http://x/?${q}`))).json()).bookings
  it('finds this company\'s booking only, with what waits', async () => {
    expect(await ask(`whatsapp=${C1}`)).toEqual([expect.objectContaining({ id: 'b1', waiting: 2 })])
  })
  it('finds nothing for an unknown chat or no customer', async () => {
    expect(await ask('whatsapp=x')).toEqual([])
    expect(await ask('email=')).toEqual([])
  })
})
