import { describe, it, expect } from 'vitest'
import { firstSilence, summariseFollowUps, type Talked } from '@/lib/sales/follow-ups'
import { readTalks } from '@/lib/sales/follow-ups-read'

// The enquiry agent, stage C: does following up bring customers back?

const NOW = new Date('2026-12-17T12:00:00Z')
const ago = (days: number) => NOW.getTime() - days * 864e5
const talk = (us: number[], them: number[], over: Partial<Talked> = {}): Talked =>
  ({ events: [...us.map(d => ({ at: ago(d), us: true })), ...them.map(d => ({ at: ago(d), us: false }))], bookedAt: null, closedAt: null, byAgent: [], ...over })
const first = (t: Talked) => firstSilence(t, NOW.getTime())

describe('the first silence', () => {
  it('is 3 days without an answer after we wrote', () => {
    expect(first(talk([2], [5]))).toBeNull()
    expect(first(talk([20, 10], [19, 9.5]))).toBeNull()
    expect(first(talk([10], [11]))).toMatchObject({ due: ago(7), followedAt: null, answered: false, waiting: true })
  })
  it('we wrote again: an answer counts for 14 days', () => {
    expect(first(talk([40, 36], [41, 30]))).toMatchObject({ followedAt: ago(36), answered: true, waiting: false })
    expect(first(talk([40, 36], [41, 10]))).toMatchObject({ followedAt: ago(36), answered: false, waiting: false })
  })
  it('they came back by themselves, so nobody followed up', () => {
    expect(first(talk([40, 33], [41, 34]))).toMatchObject({ followedAt: null, answered: true })
  })
  it('a message a day later is the same conversation, not a follow-up', () => {
    expect(first(talk([40, 39], [41]))).toMatchObject({ due: ago(36), followedAt: null })
  })
  it('what happens after the booking or the closing does not count', () => {
    expect(first(talk([40], [41], { bookedAt: ago(38) }))).toBeNull()
    expect(first(talk([40, 20], [41], { closedAt: ago(30) }))).toMatchObject({ followedAt: null, waiting: false })
    expect(first(talk([40, 36], [41], { bookedAt: ago(30) }))).toMatchObject({ followedAt: ago(36), booked: true })
  })
  it('knows the agent\'s by the time it went out', () => {
    expect(first(talk([40, 36], [41], { byAgent: [ago(36) + 60_000] }))?.agent).toBe(true)
    expect(first(talk([40, 36], [41], { byAgent: [ago(35)] }))?.agent).toBe(false)
  })
})

it('each request is in one group, by when the follow-up was due', () => {
  const r = summariseFollowUps([
    talk([20, 16], [21, 15]), talk([20, 16], [21], { byAgent: [ago(16)] }), talk([20], [21]), talk([100, 90], [101, 89]), talk([1], [2]),
  ], new Date(ago(30)), NOW)
  expect(r.followed).toEqual({ requests: 2, answered: 1, booked: 0, waiting: 0 })
  expect(r.notFollowed).toEqual({ requests: 1, answered: 0, booked: 0, waiting: 0 })
  expect(r.byAgent.requests).toBe(1)
})

describe('reading the messages', () => {
  const iso = (d: number) => new Date(ago(d)).toISOString()
  const rows: Record<string, Record<string, unknown>[]> = {
    unified_conversations: [{ id: 'u1', client_id: 'c1', whatsapp_conversation_id: 'w1' }],
    whatsapp_messages: [
      { conversation: 'w1', direction: 'outbound', sent_at: iso(20), created_at: iso(20), status: 'read' },
      { conversation: 'w1', direction: 'outbound', sent_at: iso(16), created_at: iso(16), status: 'failed' },
      { conversation: 'w1', direction: 'inbound', sent_at: iso(5), created_at: iso(5), status: 'received' }],
    email_messages: [{ conversation: 'u1', direction: 'outbound', sent_at: iso(15), created_at: iso(15) }],
    // A person's answer in the website chat counts like any other.
    website_chat_messages: [{ chat: { unified_conversation_id: 'u1' }, direction: 'outbound', created_at: iso(4) }],
    action_intents: [{ target_id: 'w1', executed_at: iso(15) }], communication_drafts: [], bookings: [],
  }
  let broken = ''
  const db = { from: (t: string) => { const q: Record<string, unknown> = {}; for (const m of ['select', 'eq', 'neq', 'in', 'gte', 'not', 'order']) q[m] = () => q; q.range = async () => (t === broken ? { data: null, error: { message: 'down' } } : { data: rows[t] ?? [], error: null }); return q } }
  const kase = (id: string, opened: number) => ({ id, client_id: 'c1', opened_at: iso(opened), closed_at: null, manual_quoted_at: null, quotes: [], plan: null, booking: null })

  it('leaves out what never arrived, and gives each request its own stretch', async () => {
    const [old, now] = await readTalks(db as never, 't', [kase('a', 21), kase('b', 6)] as never)
    expect(old.events.map(e => [e.at, e.us])).toEqual([[ago(20), true], [ago(15), true]])
    expect(now.events.map(e => [e.at, e.us]).sort()).toEqual([[ago(5), false], [ago(4), true]])
    expect(old.byAgent).toEqual([ago(15)])
  })
  it('stops when something cannot be read', async () => {
    broken = 'email_messages'
    await expect(readTalks(db as never, 't', [kase('a', 21)] as never)).rejects.toThrow(/emails: down/)
  })
})
