import { describe, it, expect } from 'vitest'
import { outcome, summarisePastClients, type WrittenTo } from '@/lib/past-clients-results'

// docs/plans/PAST-CLIENT-AGENT.md, stage C: what followed writing to a past client.

const DAY = 864e5
const NOW = Date.parse('2026-12-19T12:00:00Z')
const W = NOW - 40 * DAY
const w = (o: Partial<WrittenTo> = {}): WrittenTo => ({ clientId: 'c', writtenAt: W, agentSent: [], theyWrote: [], requests: [], bookings: [], stoppedAt: null, ...o })

describe('what followed one email', () => {
  it('an answer counts within 30 days only, and only after we wrote', () => {
    expect(outcome(w({ theyWrote: [W + 3 * DAY] }), NOW).answered).toBe(true)
    expect(outcome(w({ theyWrote: [W + 31 * DAY] }), NOW).answered).toBe(false)
    expect(outcome(w({ theyWrote: [W - DAY] }), NOW).answered).toBe(false)
  })

  it('a request or booking counts up to 6 months later', () => {
    expect(outcome(w({ requests: [W + 60 * DAY], bookings: [W + 170 * DAY] }), NOW + 200 * DAY)).toMatchObject({ enquired: true, booked: true })
    expect(outcome(w({ bookings: [W + 190 * DAY] }), NOW + 200 * DAY).booked).toBe(false)
  })

  it('the agent wrote it when an approved email went out at that moment', () => {
    expect(outcome(w({ agentSent: [W + 2000] }), NOW).agent).toBe(true)
    expect(outcome(w({ agentSent: [W - 400 * DAY] }), NOW).agent).toBe(false)
  })

  it('"don\'t write again" after the email counts; before it does not', () => {
    expect(outcome(w({ stoppedAt: W + DAY }), NOW).stopped).toBe(true)
    expect(outcome(w({ stoppedAt: W - DAY }), NOW).stopped).toBe(false)
  })

  it('too early to say: written less than 30 days ago, nothing yet', () => {
    expect(outcome(w({ writtenAt: NOW - 5 * DAY }), NOW).waiting).toBe(true)
    expect(outcome(w({ writtenAt: NOW - 5 * DAY, theyWrote: [NOW - DAY] }), NOW).waiting).toBe(false)
    expect(outcome(w(), NOW).waiting).toBe(false)
  })
})

describe('the report', () => {
  it('counts everyone, and the agent\'s emails apart', () => {
    const r = summarisePastClients([
      w({ clientId: 'a', agentSent: [W], theyWrote: [W + DAY], requests: [W + DAY], bookings: [W + 9 * DAY] }),
      w({ clientId: 'b', agentSent: [W], stoppedAt: W + DAY }),
      w({ clientId: 'c', theyWrote: [W + 2 * DAY] }),
      w({ clientId: 'd', writtenAt: NOW - DAY }),
    ], NOW)
    expect(r.all).toEqual({ written: 4, answered: 2, enquired: 1, booked: 1, stopped: 1, waiting: 1 })
    expect(r.byAgent).toEqual({ written: 2, answered: 1, enquired: 1, booked: 1, stopped: 1, waiting: 0 })
  })

  it('nobody written to: all zero', () => {
    expect(summarisePastClients([], NOW).all.written).toBe(0)
  })
})
